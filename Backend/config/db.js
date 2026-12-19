// config/db.js
// Central PostgreSQL connection pool (node-postgres).

const { Pool, types } = require('pg');
const logger = require('../lib/logger');

// Return DATE and TIMESTAMP (without time zone) columns as plain strings.
// Lesson times are wall-clock times at the school; converting them through the
// Node process time zone would silently shift them.
types.setTypeParser(1082, (v) => v); // date
types.setTypeParser(1114, (v) => (v ? v.replace(' ', 'T') : v)); // timestamp
types.setTypeParser(1700, (v) => (v === null ? null : Number(v))); // numeric -> number (money fits in double)
types.setTypeParser(20, (v) => (v === null ? null : Number(v))); // bigint counts

const APP_TIMEZONE = process.env.APP_TIMEZONE || 'Asia/Kolkata';

if (!process.env.DATABASE_URL) {
  logger.warn('DATABASE_URL is not set; database calls will fail until it is configured.');
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: Number(process.env.PG_POOL_MAX) || 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
  // Session time zone so LOCALTIMESTAMP / CURRENT_DATE follow the school's clock.
  options: `-c TimeZone=${APP_TIMEZONE.replace(/[^A-Za-z0-9_/+-]/g, '')}`,
});

pool.on('error', (err) => {
  logger.error('Unexpected error on idle PostgreSQL client', { error: err.message });
});

async function query(text, params) {
  return pool.query(text, params);
}

/**
 * Runs `fn(client)` inside a transaction. Commits on success, rolls back on error.
 */
async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

async function testDbConnection() {
  try {
    const result = await pool.query('SELECT NOW() AS server_time, current_database() AS database_name');
    return { ok: true, database: result.rows[0].database_name, serverTime: result.rows[0].server_time };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

module.exports = { pool, query, withTransaction, testDbConnection, APP_TIMEZONE };
