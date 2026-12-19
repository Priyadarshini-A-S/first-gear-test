# Database Setup & Seed Guide (Phase 3 — Option B MVP)

This guide covers the PostgreSQL MVP schema (`database/schema.sql`), the idempotent CSV seed loader (`database/seed.js`), and the verification script (`database/verifyDb.js`) inside `C:\Backend`.

---

## 1. Design Decisions Applied

1. **16 coherent Group A tables only** (UUID primary and foreign keys, uppercase enums).
2. **7 incompatible Group B CSVs excluded** (`roles`, `documents`, `invoices`, `payroll`, `test_results`, `traffic_fines`, `vehicle_expenses`).
3. **4 roles enforced via CHECK constraint on `users.role`:** `ADMIN`, `STAFF`, `INSTRUCTOR`, `LEARNER`.
4. **No `enrollment_id` column on `bookings`** (kept strictly aligned with `bookings.csv`).
5. **Audit timestamps added with safe defaults** (CSV imports specify explicit column names, so original CSVs import cleanly without edits):
   - `created_at` and `updated_at` (`TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP`) on tables: `users`, `learners`, `instructors`, `courses`, `enquiries`, `enrollments`, `vehicles`, `bookings`, `lesson_records`, `payments`, `licences`, `maintenance`, `instructor_analytics_profile`, `booking_actual_times`.
   - `created_at` only on append-style log table `instructor_attendance`.
   - `learner_feedback` keeps its existing `submitted_at` column (`DEFAULT CURRENT_TIMESTAMP`).
6. **Built-in UUID generation:** Uses PostgreSQL's native `gen_random_uuid()` (no extra extensions needed in PostgreSQL 13–18).
7. **Indexes:** Includes partial indexes on active `bookings` (`WHERE status NOT IN ('CANCELLED_EARLY', 'CANCELLED_LATE')`) to speed up overlap conflict queries.

---

## 2. First-Time Setup

### Step 1: Create the `firstgear` database in PostgreSQL
Open PowerShell or pgAdmin and run (you will be prompted for your `postgres` password):

```powershell
createdb -U postgres firstgear
```

*(Or in SQL via pgAdmin / `psql`: `CREATE DATABASE firstgear;`)*

### Step 2: Configure `C:\Backend\.env`
Copy `.env.example` to `.env` (already initialized locally if present) and replace `YOUR_POSTGRES_PASSWORD` with your actual local PostgreSQL password:

```env
PORT=5000
NODE_ENV=development
DATABASE_URL=postgresql://postgres:YOUR_POSTGRES_PASSWORD@localhost:5432/firstgear
JWT_SECRET=<your-long-random-secret>
JWT_EXPIRES_IN=1d
CORS_ORIGIN=http://localhost:5173
SEED_CSV_DIR=C:\Backend\reference-repo\analytics\data\raw
SEED_DEMO_PASSWORD=FirstGear@123
```

> **Security:** `.env` is listed in `.gitignore`. Never commit real passwords or JWT secrets.

### Step 3: Apply the schema
```powershell
npm run db:schema
```
Runs `database/schema.sql` inside a PostgreSQL transaction using `IF NOT EXISTS` (safe to re-run).

### Step 4: Seed the 16 Group A CSV files
```powershell
npm run db:seed
```
- Imports tables in strict **foreign-key dependency order** inside a **single transaction** (`BEGIN` ... `COMMIT`, rolling back cleanly on any error).
- Safe to run repeatedly (`ON CONFLICT DO NOTHING`) — reports `csvRows`, `inserted`, `skipped`, and `total` per table.
- Replaces `'REPLACE_WITH_REAL_HASH'` in `users.csv` with real `bcryptjs` hashes (salt rounds `10`).

### Step 5: Verify schema, row counts, password hashes, and constraints
```powershell
npm run db:verify
```
Tests:
- All 16 tables exist in `public`.
- Exact row counts per table.
- Zero users still contain `'REPLACE_WITH_REAL_HASH'`.
- All 4 featured demo accounts hold valid `$2...` bcrypt hashes matching `SEED_DEMO_PASSWORD`.
- `CHECK`, `UNIQUE`, and `FOREIGN KEY` constraints reject invalid inserts (executed inside a `BEGIN ... ROLLBACK` block so no test data remains).

---

## 3. Demo Login Accounts (Local Development Only)

During `npm run db:seed`, placeholder hashes from `users.csv` are replaced with genuine `bcryptjs` hashes computed from `SEED_DEMO_PASSWORD` (default in `.env.example`: `FirstGear@123`). Each of the 4 featured accounts below gets its own freshly salted hash:

| Role | Name | Email | Password Hash Format |
| :--- | :--- | :--- | :--- |
| `ADMIN` | Aarav Kulkarni | `admin1@gearup360.demo` | `bcryptjs` (`$2a$10$...`) — generated at seed time |
| `STAFF` | Meera Joshi | `staff2@gearup360.demo` | `bcryptjs` (`$2a$10$...`) — generated at seed time |
| `INSTRUCTOR` | Instructor 1 | `instructor1@gearup360.demo` | `bcryptjs` (`$2a$10$...`) — generated at seed time |
| `LEARNER` | Learner 001 | `learner001@example.test` | `bcryptjs` (`$2a$10$...`) — generated at seed time |

> Never commit generated hashes or reuse `FirstGear@123` outside local development.

---

## 4. Resetting the Database Before a Fresh Reseed (Optional)

Because `database/seed.js` uses `ON CONFLICT DO NOTHING`, re-running it will **not** overwrite existing rows. If you intentionally want to wipe and reload the 16 seeded tables from scratch in local dev, run:

```sql
TRUNCATE TABLE
  learner_feedback,
  booking_actual_times,
  instructor_attendance,
  instructor_analytics_profile,
  maintenance,
  licences,
  payments,
  lesson_records,
  bookings,
  enrollments,
  enquiries,
  vehicles,
  courses,
  instructors,
  learners,
  users
CASCADE;
```

Then run `npm run db:seed` again.

---

## 5. Known Synthetic Dataset Inconsistencies (Kept Transparent)

These anomalies exist inside the original upstream CSV files and are **not silently altered** by `seed.js`:

1. **Booking qualification mismatches (`155 / 500` rows):** Some historical CSV bookings pair an `LMV`-only instructor with a `TWO_WHEELER` vehicle (or `MCWG`-only with a `CAR`). Our backend API (`POST /api/bookings`, Phase 7) will enforce qualification checks on new bookings.
2. **Enrollment `completed_lessons` mismatch (`109 / 120` rows):** `enrollments.csv` stores a `completed_lessons` count that does not equal the number of `COMPLETED` bookings in `bookings.csv`. Our backend API (`POST /api/lessons`, Phase 7) will increment `completed_lessons` cleanly for new lessons.
3. **`booking_actual_times.instructor_attended` flags:** `instructor_attended = True` appears on `131` `SCHEDULED`, `37` `CANCELLED_LATE`, and `27` `CANCELLED_EARLY` bookings in the CSV. Analytics queries must filter by `bookings.status = 'COMPLETED'`.
4. **Placeholder passwords in source CSV:** All 135 rows in `users.csv` contain `REPLACE_WITH_REAL_HASH` (replaced by real `bcryptjs` hashes during seeding).
5. **Guardian details vs. synthetic DOBs:** `24` learners include `guardian_name`/`guardian_phone`, while `55` rows have synthetic DOBs after `2008-12-31`.
6. **Dual rating fields:** Both `lesson_records.rating` (observed 2–5) and `learner_feedback.rating` (observed 1–5) exist in the source CSVs.
