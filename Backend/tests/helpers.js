// tests/helpers.js
// Integration-test harness. Requires a disposable PostgreSQL database:
//   TEST_DATABASE_URL=postgresql://user:pass@localhost:5432/firstgear_test
// The database is rebuilt (DROP SCHEMA public CASCADE) once per test run, then
// migrated and seeded from the demo CSVs. NEVER point this at real data.

const path = require('path');
const { execFileSync } = require('child_process');

const TEST_DB = process.env.TEST_DATABASE_URL;

function requireTestDb(t) {
  if (!TEST_DB) {
    t.skip('TEST_DATABASE_URL not set; skipping database integration tests.');
    return false;
  }
  return true;
}

let prepared = false;
function prepareEnvironment() {
  if (prepared) return;
  prepared = true;
  require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
  if (!/test/i.test(TEST_DB)) throw new Error('TEST_DATABASE_URL must point to a database whose name contains "test".');
  process.env.DATABASE_URL = TEST_DB;
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'test-secret-0123456789-0123456789-abcdef';
  process.env.PAYMENT_DEV_MODE = 'true';
  delete process.env.RAZORPAY_KEY_ID;
  delete process.env.RAZORPAY_KEY_SECRET;
  process.env.SEED_DEMO_PASSWORD = 'FirstGear@123';
  process.env.SEED_CSV_DIR = path.resolve(__dirname, '..', '..', 'analytics', 'data', 'raw');
  process.env.ANALYTICS_ROOT = path.resolve(__dirname, '..', '..');

  const env = { ...process.env };
  const node = process.execPath;
  const cwd = path.resolve(__dirname, '..');
  execFileSync(node, ['-e', `
    const { Pool } = require('pg');
    const p = new Pool({ connectionString: process.env.DATABASE_URL });
    p.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;').then(() => p.end()).catch((e) => { console.error(e.message); process.exit(1); });
  `], { cwd, env, stdio: 'inherit' });
  execFileSync(node, ['database/migrate.js'], { cwd, env, stdio: 'ignore' });
  execFileSync(node, ['database/seed.js'], { cwd, env, stdio: 'ignore' });
}

let server;
let baseUrl;
async function startApp() {
  prepareEnvironment();
  if (server) return baseUrl;
  const app = require('../app');
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
  return baseUrl;
}

async function stopApp() {
  if (server) await new Promise((r) => server.close(r));
  server = null;
  await require('../config/db').pool.end().catch(() => {});
}

async function api(method, url, { token, body, headers = {} } = {}) {
  const res = await fetch(`${baseUrl}${url}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
  });
  const type = res.headers.get('content-type') || '';
  const data = type.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer());
  return { status: res.status, body: data, headers: res.headers };
}

async function login(email, password = 'FirstGear@123') {
  const r = await api('POST', '/api/auth/login', { body: { email, password } });
  if (r.status !== 200) throw new Error(`Login failed for ${email}: ${JSON.stringify(r.body)}`);
  return r.body.data;
}

function db() {
  return require('../config/db');
}

/** Returns a local 'YYYY-MM-DDTHH:mm' string N days from today at the given hour. */
async function futureSlot(daysAhead, hour, minutes = 0, durationMin = 60) {
  const { rows } = await db().query(
    `SELECT to_char(CURRENT_DATE + $1::int + make_interval(hours => $2, mins => $3), 'YYYY-MM-DD"T"HH24:MI') AS s,
            to_char(CURRENT_DATE + $1::int + make_interval(hours => $2, mins => $3 + $4), 'YYYY-MM-DD"T"HH24:MI') AS e`,
    [daysAhead, hour, minutes, durationMin]
  );
  return { startAt: rows[0].s, endAt: rows[0].e };
}

module.exports = { requireTestDb, startApp, stopApp, api, login, db, futureSlot };
