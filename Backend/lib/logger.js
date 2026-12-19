// lib/logger.js
// Tiny structured (JSON lines) logger. Set LOG_LEVEL=debug|info|warn|error.
// In development with LOG_FORMAT=pretty, lines are printed human-readably.

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40, silent: 100 };

function threshold() {
  const configured = process.env.LOG_LEVEL || (process.env.NODE_ENV === 'test' ? 'silent' : 'info');
  return LEVELS[configured] ?? LEVELS.info;
}

const SECRET_KEYS = /pass(word)?|secret|token|authorization|signature|key_secret/i;

function redact(value, depth = 0) {
  if (!value || typeof value !== 'object' || depth > 4) return value;
  if (Array.isArray(value)) return value.map((v) => redact(v, depth + 1));
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    out[k] = SECRET_KEYS.test(k) ? '[REDACTED]' : redact(v, depth + 1);
  }
  return out;
}

function write(level, message, meta) {
  if (LEVELS[level] < threshold()) return;
  const entry = { time: new Date().toISOString(), level, message, ...redact(meta || {}) };
  const line =
    process.env.LOG_FORMAT === 'pretty'
      ? `[${entry.time}] ${level.toUpperCase()} ${message}${meta ? ' ' + JSON.stringify(redact(meta)) : ''}`
      : JSON.stringify(entry);
  (level === 'error' || level === 'warn' ? process.stderr : process.stdout).write(line + '\n');
}

module.exports = {
  debug: (m, meta) => write('debug', m, meta),
  info: (m, meta) => write('info', m, meta),
  warn: (m, meta) => write('warn', m, meta),
  error: (m, meta) => write('error', m, meta),
};
