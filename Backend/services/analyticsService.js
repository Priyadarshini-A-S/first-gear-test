// services/analyticsService.js
// Feeds live PostgreSQL data to the Python scoring engine (analytics/app/cli.py)
// and caches the result briefly. Role filtering happens in routes/analytics.js;
// the Python side never touches the database.
//
// Config:
//   ANALYTICS_PYTHON      python executable (default: "python3", or "python" on Windows)
//   ANALYTICS_ROOT        repository root containing the analytics/ package (default: ..)
//   ANALYTICS_CACHE_SECONDS  cache lifetime (default 60)
//   ANALYTICS_TIMEOUT_MS     engine timeout (default 60000)

const path = require('path');
const { spawn } = require('child_process');
const { query } = require('../config/db');
const logger = require('../lib/logger');
const { HttpError } = require('../lib/http');

const ROOT = path.resolve(process.env.ANALYTICS_ROOT || path.join(__dirname, '..', '..'));
const PYTHON = process.env.ANALYTICS_PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
const CACHE_MS = (Number(process.env.ANALYTICS_CACHE_SECONDS) || 60) * 1000;
const TIMEOUT_MS = Number(process.env.ANALYTICS_TIMEOUT_MS) || 60000;

let cache = null; // { at, result }
let inflight = null;

async function loadFrames() {
  const sql = {
    instructors: 'SELECT id, user_id, status, qualification FROM instructors',
    users: "SELECT id, name FROM users WHERE role = 'INSTRUCTOR'",
    instructor_analytics_profile: 'SELECT instructor_id, employment_status, experience_years, joined_date FROM instructor_analytics_profile',
    bookings: 'SELECT id, learner_id, instructor_id, start_at, end_at, status FROM bookings',
    booking_actual_times: 'SELECT booking_id, actual_start_at, actual_end_at, actual_duration_minutes, instructor_attended FROM booking_actual_times',
    lesson_records: 'SELECT id, booking_id, instructor_id, skill_scores FROM lesson_records',
    learner_feedback: 'SELECT instructor_id, learner_id, rating, submitted_at FROM learner_feedback',
    learners: 'SELECT id, licence_status, primary_instructor_id FROM learners',
    enrollments: 'SELECT learner_id, status, total_lessons, completed_lessons FROM enrollments',
  };
  const entries = await Promise.all(
    Object.entries(sql).map(async ([name, text]) => [name, (await query(text)).rows])
  );
  const asOf = (await query("SELECT to_char(LOCALTIMESTAMP, 'YYYY-MM-DD\"T\"HH24:MI:SS') AS now")).rows[0].now;
  return { frames: Object.fromEntries(entries), asOf };
}

function runEngine(payload) {
  return new Promise((resolve, reject) => {
    let child;
    try {
      child = spawn(PYTHON, ['-m', 'analytics.app.cli'], {
        cwd: ROOT,
        env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONDONTWRITEBYTECODE: '1' },
        stdio: ['pipe', 'pipe', 'pipe'],
      });
    } catch (err) {
      return reject(err);
    }
    const out = [];
    const errOut = [];
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new HttpError(504, 'The analytics engine took too long to respond.'));
    }, TIMEOUT_MS);

    child.stdout.on('data', (d) => out.push(d));
    child.stderr.on('data', (d) => errOut.push(d));
    child.on('error', (err) => {
      clearTimeout(timer);
      logger.error('Could not start the analytics engine', { python: PYTHON, error: err.message });
      reject(new HttpError(503, `Analytics engine unavailable: could not start "${PYTHON}". Install Python 3.10+ and run "pip install -r analytics/requirements.txt", or set ANALYTICS_PYTHON.`));
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      const stdout = Buffer.concat(out).toString('utf8');
      const stderr = Buffer.concat(errOut).toString('utf8');
      let parsed;
      try {
        parsed = JSON.parse(stdout);
      } catch {
        logger.error('Analytics engine returned invalid output', { code, stderr: stderr.slice(-2000) });
        const missingDeps = /No module named '(pandas|numpy)'/.exec(stderr);
        return reject(new HttpError(503, missingDeps
          ? `Analytics engine is missing the "${missingDeps[1]}" package. Run "pip install -r analytics/requirements.txt".`
          : 'The analytics engine failed. Check the server logs for details.'));
      }
      if (code !== 0 || parsed.error) {
        logger.error('Analytics engine rejected the payload', { code, error: parsed.error });
        return reject(new HttpError(500, `Analytics engine error: ${parsed.error || `exit code ${code}`}`));
      }
      resolve(parsed);
    });
    child.stdin.on('error', () => {}); // handled by 'close'
    child.stdin.end(JSON.stringify(payload));
  });
}

/** Returns the full analytics result (all instructors). Callers must filter by role. */
async function getAnalytics({ refresh = false } = {}) {
  if (!refresh && cache && Date.now() - cache.at < CACHE_MS) return cache.result;
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const started = Date.now();
      const payload = await loadFrames();
      const result = await runEngine(payload);
      logger.info('Analytics computed', { ms: Date.now() - started, instructors: result.instructors?.length });
      cache = { at: Date.now(), result };
      return result;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

function invalidate() {
  cache = null;
}

module.exports = { getAnalytics, invalidate, runEngine };
