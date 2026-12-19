// database/migrate.js
// Minimal forward-only SQL migration runner (no extra dependencies).
//
//   npm run db:migrate            apply pending migrations
//   npm run db:migrate -- --status  list applied / pending migrations
//
// Each file in database/migrations/ runs once, inside its own transaction, and
// is recorded in schema_migrations with a checksum. Editing an applied file is
// detected and reported instead of silently re-running it.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const MIGRATIONS_DIR = path.join(__dirname, 'migrations');

function listMigrationFiles() {
  return fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => /^\d{3}_[\w-]+\.sql$/.test(f))
    .sort();
}

function checksum(sql) {
  return crypto.createHash('sha256').update(sql.replace(/\r\n/g, '\n')).digest('hex');
}

async function ensureTable(client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version    TEXT PRIMARY KEY,
      checksum   TEXT NOT NULL,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`);
}

async function runMigrations(pool, { log = console.log } = {}) {
  const client = await pool.connect();
  try {
    // Serialise concurrent runners (e.g. two server instances starting).
    await client.query('SELECT pg_advisory_lock(727001)');
    await ensureTable(client);
    const { rows } = await client.query('SELECT version, checksum FROM schema_migrations');
    const applied = new Map(rows.map((r) => [r.version, r.checksum]));
    const results = [];

    for (const file of listMigrationFiles()) {
      const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
      const sum = checksum(sql);
      if (applied.has(file)) {
        if (applied.get(file) !== sum) {
          log(`[MIGRATE] WARNING: ${file} changed after it was applied (checksum mismatch). Not re-running.`);
        }
        continue;
      }
      log(`[MIGRATE] Applying ${file} ...`);
      try {
        await client.query('BEGIN');
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations(version, checksum) VALUES ($1, $2)', [file, sum]);
        await client.query('COMMIT');
        results.push(file);
      } catch (err) {
        await client.query('ROLLBACK');
        err.message = `Migration ${file} failed and was rolled back: ${err.message}`;
        throw err;
      }
    }
    return results;
  } finally {
    await client.query('SELECT pg_advisory_unlock(727001)').catch(() => {});
    client.release();
  }
}

async function status(pool) {
  const client = await pool.connect();
  try {
    await ensureTable(client);
    const { rows } = await client.query('SELECT version, applied_at FROM schema_migrations ORDER BY version');
    const applied = new Set(rows.map((r) => r.version));
    return listMigrationFiles().map((f) => ({
      migration: f,
      state: applied.has(f) ? 'applied' : 'pending',
      appliedAt: rows.find((r) => r.version === f)?.applied_at || null,
    }));
  } finally {
    client.release();
  }
}

module.exports = { runMigrations, status, listMigrationFiles };

if (require.main === module) {
  const { pool } = require('../config/db');
  (async () => {
    try {
      if (process.argv.includes('--status')) {
        console.table(await status(pool));
      } else {
        const applied = await runMigrations(pool);
        console.log(applied.length ? `[MIGRATE] Applied ${applied.length} migration(s).` : '[MIGRATE] Database is up to date.');
      }
    } catch (err) {
      console.error(`[MIGRATE] ${err.message}`);
      process.exitCode = 1;
    } finally {
      await pool.end();
    }
  })();
}
