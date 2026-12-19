// config/db.js
// Central PostgreSQL connection pool using node-postgres (pg).
// A "pool" reuses open database connections across requests,
// which is much faster and safer than opening a new connection per query.

const { Pool } = require('pg');

if (!process.env.DATABASE_URL) {
  console.warn('[DB] Warning: DATABASE_URL is not set in environment variables.');
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  // Reasonable defaults for local/student MVP development
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

// Log unexpected errors on idle clients so the process does not silently misbehave
pool.on('error', (err) => {
  console.error('[DB] Unexpected error on idle PostgreSQL client:', err.message);
});

/**
 * Helper for running a simple parameterized query.
 * Always pass user inputs in `params` ($1, $2, ...) to prevent SQL injection.
 */
async function query(text, params) {
  return pool.query(text, params);
}

/**
 * Checks whether PostgreSQL is reachable right now.
 * Returns { ok: true, serverTime } or { ok: false, error }.
 */
async function testDbConnection() {
  try {
    const result = await pool.query('SELECT NOW() AS server_time, current_database() AS database_name');
    return {
      ok: true,
      database: result.rows[0].database_name,
      serverTime: result.rows[0].server_time,
    };
  } catch (err) {
    return {
      ok: false,
      error: err.message,
    };
  }
}

module.exports = {
  pool,
  query,
  testDbConnection,
};
