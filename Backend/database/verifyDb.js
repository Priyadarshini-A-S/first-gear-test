// database/verifyDb.js
// Verifies schema tables, row counts, bcrypt password hashes, and database constraints.
// Constraint tests run inside a ROLLBACK transaction so no test rows stay in the database.
//
// Run with: npm run db:verify

const path = require('path');
const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const { pool } = require('../config/db');

const EXPECTED_TABLES = [
  'users',
  'learners',
  'instructors',
  'courses',
  'enquiries',
  'enrollments',
  'vehicles',
  'bookings',
  'lesson_records',
  'payments',
  'licences',
  'maintenance',
  'instructor_analytics_profile',
  'instructor_attendance',
  'booking_actual_times',
  'learner_feedback',
  'payment_events',
  'vehicle_documents',
  'schema_migrations',
];

async function expectError(client, label, sql, params, expectedCode) {
  await client.query('SAVEPOINT sp_test');
  try {
    await client.query(sql, params);
    await client.query('RELEASE SAVEPOINT sp_test');
    throw new Error(`Expected error ${expectedCode} for "${label}", but query succeeded!`);
  } catch (err) {
    await client.query('ROLLBACK TO SAVEPOINT sp_test');
    if (err.code === expectedCode) {
      console.log(`  [PASS] ${label} (rejected with PostgreSQL code ${err.code})`);
    } else {
      throw new Error(`Unexpected error for "${label}": ${err.code || err.message}`);
    }
  }
}

async function verify() {
  const client = await pool.connect();
  try {
    console.log('=== 1. TABLE CHECK ===');
    const tblRes = await client.query(`
      SELECT tablename
      FROM pg_tables
      WHERE schemaname = 'public'
      ORDER BY tablename
    `);
    const foundTables = tblRes.rows.map((r) => r.tablename);
    const missing = EXPECTED_TABLES.filter((t) => !foundTables.includes(t));
    console.log(`Found ${foundTables.length} public table(s). Missing expected Group A tables: ${missing.length}`);
    if (missing.length > 0) {
      console.error('Missing tables:', missing);
      process.exitCode = 1;
      return;
    }

    console.log('\n=== 2. ROW COUNTS ===');
    const counts = [];
    for (const table of EXPECTED_TABLES) {
      const res = await client.query(`SELECT COUNT(*)::int AS count FROM ${table}`);
      counts.push({ table, rows: res.rows[0].count });
    }
    console.table(counts);

    console.log('\n=== 3. BCRYPT HASH CHECK ===');
    const demoPass = process.env.SEED_DEMO_PASSWORD || 'FirstGear@123';
    const userRes = await client.query(`
      SELECT email, role, password_hash
      FROM users
      WHERE email IN (
        'admin1@gearup360.demo',
        'staff2@gearup360.demo',
        'instructor1@gearup360.demo',
        'learner001@example.test'
      )
      ORDER BY role
    `);
    const placeholderRes = await client.query(
      `SELECT COUNT(*)::int AS count FROM users WHERE password_hash = 'REPLACE_WITH_REAL_HASH'`
    );
    console.log(`Users still having placeholder hash: ${placeholderRes.rows[0].count}`);
    for (const u of userRes.rows) {
      const isBcrypt = u.password_hash.startsWith('$2');
      const matches = await bcrypt.compare(demoPass, u.password_hash);
      console.log(`  [${matches && isBcrypt ? 'PASS' : 'FAIL'}] ${u.role} (${u.email}): bcrypt=${isBcrypt}, matches=${matches}`);
    }

    console.log('\n=== 4. CONSTRAINT TESTS (rolled back cleanly) ===');
    await client.query('BEGIN');

    await expectError(
      client,
      'users.role rejects invalid role',
      `INSERT INTO users (name, email, password_hash, role, phone)
       VALUES ($1, $2, $3, $4, $5)`,
      ['Bad Role', 'badrole@test.local', 'hash', 'SUPERADMIN', '+910000000001'],
      '23514'
    );

    await expectError(
      client,
      'users.email rejects duplicate email',
      `INSERT INTO users (name, email, password_hash, role, phone)
       VALUES ($1, $2, $3, $4, $5)`,
      ['Dup Admin', 'admin1@gearup360.demo', 'hash', 'ADMIN', '+910000000002'],
      '23505'
    );

    await expectError(
      client,
      'bookings.learner_id rejects missing learner FK',
      `INSERT INTO bookings (learner_id, instructor_id, vehicle_id, start_at, end_at, status)
       VALUES ('00000000-0000-0000-0000-000000000001',
               (SELECT id FROM instructors LIMIT 1),
               (SELECT id FROM vehicles LIMIT 1),
               '2027-01-01 09:00:00', '2027-01-01 09:45:00', 'SCHEDULED')`,
      [],
      '23503'
    );

    await expectError(
      client,
      'bookings rejects end_at <= start_at',
      `INSERT INTO bookings (learner_id, instructor_id, vehicle_id, start_at, end_at, status)
       VALUES ((SELECT id FROM learners LIMIT 1),
               (SELECT id FROM instructors LIMIT 1),
               (SELECT id FROM vehicles LIMIT 1),
               '2027-01-01 10:00:00', '2027-01-01 09:00:00', 'SCHEDULED')`,
      [],
      '23514'
    );

    await expectError(
      client,
      'payments rejects non-positive amount',
      `INSERT INTO payments (learner_id, enrollment_id, amount, method, status)
       VALUES ((SELECT id FROM learners LIMIT 1),
               (SELECT id FROM enrollments LIMIT 1),
               -50, 'UPI', 'SUCCESS')`,
      [],
      '23514'
    );

    await expectError(
      client,
      'lesson_records rejects duplicate booking_id',
      `INSERT INTO lesson_records (booking_id, instructor_id, topics, skill_scores, rating)
       VALUES ((SELECT booking_id FROM lesson_records LIMIT 1),
               (SELECT instructor_id FROM lesson_records LIMIT 1),
               'Duplicate test', '{"steering":4}'::jsonb, 4)`,
      [],
      '23505'
    );

    await client.query('ROLLBACK');
    console.log('\n[VERIFY] All checks finished cleanly (test transaction rolled back).');
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch (_) {}
    console.error('[VERIFY] Failed:', err.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

verify();
