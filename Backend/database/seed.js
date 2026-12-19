// database/seed.js
// Imports the 16 coherent Group A CSV files into PostgreSQL in foreign-key order.
//
// Features:
// - Uses a single PostgreSQL transaction (all succeed, or all roll back).
// - Safe to re-run repeatedly using ON CONFLICT DO NOTHING.
// - Replaces 'REPLACE_WITH_REAL_HASH' in users.csv with genuine bcryptjs hashes.
// - Reports CSV row count, newly inserted rows, and total rows in DB per table.
// - Does NOT import the 7 incompatible Group B sample CSVs.
//
// Run with: npm run db:seed

const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const { pool } = require('../config/db');

// Relative paths are resolved from the Backend folder.
const CSV_DIR = path.resolve(
  path.join(__dirname, '..'),
  process.env.SEED_CSV_DIR || path.join('..', 'analytics', 'data', 'raw')
);

// Password applied during local seeding only (configurable in .env)
const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD || 'FirstGear@123';

// One representative demo account per role receives its own freshly salted bcrypt hash.
const DEMO_ACCOUNTS = new Set([
  'admin1@gearup360.demo',
  'staff2@gearup360.demo',
  'instructor1@gearup360.demo',
  'learner001@example.test',
]);

/**
 * Simple RFC-4180 CSV parser (handles quoted strings and escaped "" quotes,
 * which is required for addresses and JSON skill_scores inside lesson_records.csv).
 */
function parseCSV(content) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < content.length; i++) {
    const ch = content[i];
    const next = content[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      // Ignore carriage return; handle newline below
    } else if (ch === '\n') {
      row.push(field);
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  const headers = rows[0];
  return rows.slice(1).map((values) => {
    const record = {};
    headers.forEach((header, idx) => {
      record[header.trim()] = values[idx] !== undefined ? values[idx] : '';
    });
    return record;
  });
}

function emptyToNull(value) {
  return value === '' || value === undefined ? null : value;
}

function parseBool(value) {
  const normalized = String(value).trim().toLowerCase();
  if (normalized === 'true' || normalized === '1') return true;
  if (normalized === 'false' || normalized === '0') return false;
  throw new Error(`Invalid boolean value in CSV: "${value}"`);
}

function loadCsv(filename) {
  const fullPath = path.join(CSV_DIR, filename);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`CSV file not found: ${fullPath}`);
  }
  const content = fs.readFileSync(fullPath, 'utf8');
  return parseCSV(content);
}

/**
 * Inserts rows for one table and returns summary counts.
 */
async function importTable(client, tableName, rows, columns, conflictClause, mapRow) {
  const placeholders = columns.map((_, idx) => `$${idx + 1}`).join(', ');
  const sql = `
    INSERT INTO ${tableName} (${columns.join(', ')})
    VALUES (${placeholders})
    ${conflictClause}
  `;

  let inserted = 0;
  for (const row of rows) {
    const values = await mapRow(row);
    const result = await client.query(sql, values);
    inserted += result.rowCount;
  }

  const countResult = await client.query(`SELECT COUNT(*)::int AS total FROM ${tableName}`);
  const total = countResult.rows[0].total;

  return { tableName, csvRows: rows.length, inserted, skipped: rows.length - inserted, total };
}

async function seed() {
  if (process.env.NODE_ENV === 'production' && process.env.SEED_ALLOW_PRODUCTION !== 'true') {
    console.error('[SEED] Refusing to load demo data with NODE_ENV=production (all demo users share one password).');
    process.exitCode = 1;
    await pool.end();
    return;
  }
  const applied = await pool.query(
    "SELECT to_regclass('public.schema_migrations') IS NOT NULL AS ok"
  );
  if (!applied.rows[0].ok) {
    console.error('[SEED] Run "npm run db:migrate" before seeding.');
    process.exitCode = 1;
    await pool.end();
    return;
  }
  console.log(`[SEED] Reading Group A CSV files from: ${CSV_DIR}`);

  // Pre-hash demo password once for general non-featured accounts (faster than 135 hashes)
  // and generate individual salted hashes for the 4 featured demo login accounts.
  const sharedHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  const client = await pool.connect();
  const summaries = [];

  try {
    await client.query('BEGIN');

    // 1. users
    summaries.push(
      await importTable(
        client,
        'users',
        loadCsv('users.csv'),
        ['id', 'name', 'email', 'password_hash', 'role', 'phone'],
        'ON CONFLICT (id) DO NOTHING',
        async (r) => {
          const passwordHash =
            r.password_hash && r.password_hash !== 'REPLACE_WITH_REAL_HASH'
              ? r.password_hash
              : DEMO_ACCOUNTS.has(r.email)
                ? await bcrypt.hash(DEMO_PASSWORD, 10)
                : sharedHash;
          return [r.id, r.name, r.email, passwordHash, r.role, r.phone];
        }
      )
    );

    // 2. learners (depends on users)
    summaries.push(
      await importTable(
        client,
        'learners',
        loadCsv('learners.csv'),
        ['id', 'user_id', 'dob', 'address', 'guardian_name', 'guardian_phone'],
        'ON CONFLICT (id) DO NOTHING',
        (r) => [
          r.id,
          r.user_id,
          r.dob,
          r.address,
          emptyToNull(r.guardian_name),
          emptyToNull(r.guardian_phone),
        ]
      )
    );

    // 3. instructors (depends on users)
    summaries.push(
      await importTable(
        client,
        'instructors',
        loadCsv('instructors.csv'),
        ['id', 'user_id', 'gender', 'qualification', 'status'],
        'ON CONFLICT (id) DO NOTHING',
        (r) => [r.id, r.user_id, emptyToNull(r.gender), r.qualification, r.status]
      )
    );

    // 4. courses
    summaries.push(
      await importTable(
        client,
        'courses',
        loadCsv('courses.csv'),
        ['id', 'name', 'price', 'vehicle_type', 'total_lessons', 'lesson_duration'],
        'ON CONFLICT (id) DO NOTHING',
        (r) => [r.id, r.name, r.price, r.vehicle_type, Number(r.total_lessons), Number(r.lesson_duration)]
      )
    );

    // 5. vehicles
    summaries.push(
      await importTable(
        client,
        'vehicles',
        loadCsv('vehicles.csv'),
        ['id', 'registration_number', 'vehicle_type', 'model', 'status', 'insurance_expiry'],
        'ON CONFLICT (id) DO NOTHING',
        (r) => [r.id, r.registration_number, r.vehicle_type, r.model, r.status, r.insurance_expiry]
      )
    );

    // 6. enquiries (depends on courses)
    summaries.push(
      await importTable(
        client,
        'enquiries',
        loadCsv('enquiries.csv'),
        ['id', 'name', 'phone', 'course_id', 'source', 'status'],
        'ON CONFLICT (id) DO NOTHING',
        (r) => [r.id, r.name, r.phone, r.course_id, r.source, r.status]
      )
    );

    // 7. enrollments (depends on learners, courses)
    summaries.push(
      await importTable(
        client,
        'enrollments',
        loadCsv('enrollments.csv'),
        ['id', 'learner_id', 'course_id', 'enrolled_at', 'total_lessons', 'completed_lessons', 'agreed_price', 'status'],
        'ON CONFLICT (id) DO NOTHING',
        (r) => [
          r.id,
          r.learner_id,
          r.course_id,
          r.enrolled_at,
          Number(r.total_lessons),
          Number(r.completed_lessons),
          r.agreed_price,
          r.status,
        ]
      )
    );

    // 8. bookings (depends on learners, instructors, vehicles)
    summaries.push(
      await importTable(
        client,
        'bookings',
        loadCsv('bookings.csv'),
        ['id', 'learner_id', 'instructor_id', 'vehicle_id', 'start_at', 'end_at', 'status'],
        'ON CONFLICT (id) DO NOTHING',
        (r) => [r.id, r.learner_id, r.instructor_id, r.vehicle_id, r.start_at, r.end_at, r.status]
      )
    );

    // 9. lesson_records (depends on bookings, instructors)
    summaries.push(
      await importTable(
        client,
        'lesson_records',
        loadCsv('lesson_records.csv'),
        ['id', 'booking_id', 'instructor_id', 'topics', 'skill_scores', 'remarks', 'rating'],
        'ON CONFLICT (id) DO NOTHING',
        (r) => [
          r.id,
          r.booking_id,
          r.instructor_id,
          r.topics,
          JSON.stringify(JSON.parse(r.skill_scores)),
          emptyToNull(r.remarks),
          emptyToNull(r.rating) !== null ? Number(r.rating) : null,
        ]
      )
    );

    // 10. payments (depends on learners, enrollments)
    summaries.push(
      await importTable(
        client,
        'payments',
        loadCsv('payments.csv'),
        ['id', 'learner_id', 'enrollment_id', 'amount', 'method', 'status', 'payment_date'],
        'ON CONFLICT (id) DO NOTHING',
        (r) => [r.id, r.learner_id, r.enrollment_id, r.amount, r.method, r.status, r.payment_date]
      )
    );

    // 11. licences (depends on learners)
    summaries.push(
      await importTable(
        client,
        'licences',
        loadCsv('licences.csv'),
        ['id', 'learner_id', 'licence_number', 'issue_date', 'expiry_date', 'test_date', 'test_result'],
        'ON CONFLICT (id) DO NOTHING',
        (r) => [
          r.id,
          r.learner_id,
          r.licence_number,
          emptyToNull(r.issue_date),
          emptyToNull(r.expiry_date),
          emptyToNull(r.test_date),
          r.test_result,
        ]
      )
    );

    // 12. maintenance (depends on vehicles)
    summaries.push(
      await importTable(
        client,
        'maintenance',
        loadCsv('maintenance.csv'),
        ['id', 'vehicle_id', 'description', 'cost', 'service_date', 'status'],
        'ON CONFLICT (id) DO NOTHING',
        (r) => [r.id, r.vehicle_id, r.description, r.cost, r.service_date, r.status]
      )
    );

    // 13. instructor_analytics_profile (depends on instructors)
    summaries.push(
      await importTable(
        client,
        'instructor_analytics_profile',
        loadCsv('instructor_analytics_profile.csv'),
        [
          'instructor_id',
          'monthly_salary',
          'experience_years',
          'employment_status',
          'weekly_working_hours',
          'joined_date',
        ],
        'ON CONFLICT (instructor_id) DO NOTHING',
        (r) => [
          r.instructor_id,
          emptyToNull(r.monthly_salary),
          emptyToNull(r.experience_years) !== null ? Number(r.experience_years) : null,
          r.employment_status,
          emptyToNull(r.weekly_working_hours) !== null ? Number(r.weekly_working_hours) : null,
          r.joined_date,
        ]
      )
    );

    // 14. instructor_attendance: intentionally NOT imported. Staff attendance was
    //     removed from FirstGear; the table is kept only for legacy data.

    // 15. booking_actual_times (depends on bookings)
    summaries.push(
      await importTable(
        client,
        'booking_actual_times',
        loadCsv('booking_actual_times.csv'),
        [
          'booking_id',
          'actual_start_at',
          'actual_end_at',
          'actual_duration_minutes',
          'instructor_attended',
        ],
        'ON CONFLICT (booking_id) DO NOTHING',
        (r) => [
          r.booking_id,
          emptyToNull(r.actual_start_at),
          emptyToNull(r.actual_end_at),
          emptyToNull(r.actual_duration_minutes) !== null ? Number(r.actual_duration_minutes) : null,
          parseBool(r.instructor_attended),
        ]
      )
    );

    // 16. learner_feedback (depends on lesson_records, bookings, learners, instructors)
    summaries.push(
      await importTable(
        client,
        'learner_feedback',
        loadCsv('learner_feedback.csv'),
        [
          'id',
          'lesson_record_id',
          'booking_id',
          'learner_id',
          'instructor_id',
          'rating',
          'feedback_comment',
          'submitted_at',
        ],
        'ON CONFLICT (id) DO NOTHING',
        (r) => [
          r.id,
          r.lesson_record_id,
          r.booking_id,
          r.learner_id,
          r.instructor_id,
          Number(r.rating),
          emptyToNull(r.feedback_comment),
          r.submitted_at,
        ]
      )
    );

    // Derive the post-migration columns (licence status, payment status,
    // transaction ids, receipts, lesson links, vehicle documents) for imported rows.
    await client.query(fs.readFileSync(path.join(__dirname, 'backfill.sql'), 'utf8'));

    await client.query('COMMIT');

    console.log('\n[SEED] Import completed successfully:');
    console.table(summaries);
    console.log(
      '[SEED] Note: Placeholder passwords were replaced with real bcryptjs hashes from SEED_DEMO_PASSWORD (see docs/DATABASE_SETUP.md).'
    );
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('[SEED] Failed and rolled back entire transaction:', err.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

seed();
