# Database setup, migrations and demo data

The application schema lives in `Backend/database/migrations/` and is applied by
`database/migrate.js`. The server also applies pending migrations on startup
unless `AUTO_MIGRATE=false` (the default in production).

| Migration | Purpose |
|---|---|
| `000_baseline.sql` | Original 16-table MVP schema (idempotent `IF NOT EXISTS`) |
| `001_core_workflows.sql` | Accounts (active flag, session revocation, walkthrough state); learner licence status and primary instructor; lesson type/notes/cancellation/no-show; payment workflow (pending/refunded, transaction IDs, idempotency, receipts, payment events); fleet details, vehicle documents, richer maintenance; overlap exclusion constraints; backfills |
| `002_leave_requests.sql` | Leave requests and learner absence notices |

## 1. First-time setup

```powershell
createdb -U postgres firstgear
cd Backend
copy .env.example .env       # set DATABASE_URL and JWT_SECRET
npm install
npm run db:migrate
npm run db:seed              # optional demo data
npm run db:verify            # optional checks
```

`npm run db:migrate:status` lists applied and pending migrations.
`npm run db:schema` is kept as an alias of `db:migrate` for older instructions.

## 2. Upgrading an existing database

Databases created with the old `npm run db:schema` + `npm run db:seed` are upgraded
in place by `npm run db:migrate`:

* The baseline migration is recorded without changing existing tables.
* Migration 001 maps the latest legacy licence record per learner to the new
  status (PASS → APPROVED, FAIL → REJECTED, PENDING → APPLIED, NOT_BOOKED →
  NOT_APPLIED); sets each learner's primary instructor to the instructor who
  taught most of their lessons; gives legacy payments `FG-LEGACY-…`
  transaction IDs and receipt numbers; derives enrollment payment status; links
  lessons to the learner's enrollment where there is exactly one; and creates an
  insurance document per vehicle from `insurance_expiry`.
* Nothing is dropped. `licences` and `instructor_attendance` remain as
  read-only, deprecated tables (see the table comments).

Take a backup first if the database holds real data:
`pg_dump -Fc -d firstgear -f firstgear_before_migration.dump`.

### btree_gist and overlap constraints
Migration 001 tries `CREATE EXTENSION btree_gist` and adds exclusion
constraints that make overlapping active lessons impossible at the database
level. If the database role cannot create extensions, the migration logs a
notice and continues; the API still enforces the same rule inside a locked
transaction. To add the constraints later, have a superuser run
`CREATE EXTENSION btree_gist;` and re-apply the `DO $$ … $$` block from the migration.

## 3. Demo data

`npm run db:seed` imports the demo CSVs from `analytics/data/raw/` (configurable
via `SEED_CSV_DIR`, relative to `Backend/`) in one transaction, safe to re-run
(`ON CONFLICT DO NOTHING`), then runs `database/backfill.sql` to fill the
migration-001 columns for the imported rows.

* Every demo account gets the password from `SEED_DEMO_PASSWORD`.
* Staff attendance CSVs are no longer imported.
* The seeder refuses to run with `NODE_ENV=production` unless
  `SEED_ALLOW_PRODUCTION=true`.

## 4. Time zone

Lesson times are stored as local wall-clock `TIMESTAMP` values. Each database
session uses `APP_TIMEZONE` (default `Asia/Kolkata`), so "today", "upcoming"
and late-cancellation rules follow the school's clock.
