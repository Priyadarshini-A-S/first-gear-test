// database/applySchema.js
// Reads database/schema.sql and applies it inside a single PostgreSQL transaction.
// Run with: npm run db:schema

const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const { pool } = require('../config/db');

async function applySchema() {
  const schemaPath = path.join(__dirname, 'schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');

  const client = await pool.connect();
  try {
    console.log('[SCHEMA] Applying database/schema.sql ...');
    await client.query('BEGIN');
    await client.query(sql);
    await client.query('COMMIT');
    console.log('[SCHEMA] Success! All 16 Group A tables and indexes are ready.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('[SCHEMA] Failed and rolled back:', err.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

applySchema();
