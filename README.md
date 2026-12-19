# FirstGear Driving School Management System

FirstGear runs a driving school end to end: learners and enrollments, lesson
scheduling with conflict prevention, instructor lesson records, course-fee
payments (desk and online), fleet and maintenance, leave requests, a simple
licence application status, and **FirstGear Intelligence**, instructor
performance analytics computed from live data.

| Area | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, driver.js (guided tours) |
| Backend | Node.js 18+ (tested on 22), Express 4, JWT, express-validator |
| Database | PostgreSQL 13+ (tested on 16), SQL migrations |
| Analytics | Python 3.10+, pandas, NumPy (called by the backend) |
| Payments | Razorpay (test or live keys) with a labelled local development sandbox |

```
frontend/ (React SPA) ──/api──▶ Backend/ (Express REST API) ──▶ PostgreSQL
                                     │
                                     └─ spawns python -m analytics.app.cli (JSON in/out)
```

---

## 1. Quick start (local)

### Prerequisites
* Node.js 18.18+ and npm
* PostgreSQL 13+ running locally
* Python 3.10+ (only needed for FirstGear Intelligence)

### 1.1 Database
```powershell
createdb -U postgres firstgear
```

### 1.2 Backend
```powershell
cd Backend
copy .env.example .env        # macOS/Linux: cp .env.example .env
# edit .env: DATABASE_URL, JWT_SECRET (>= 32 random chars), PAYMENT_DEV_MODE=true for local
npm install
npm run db:migrate            # creates/upgrades the schema (safe to re-run)
npm run db:seed               # OPTIONAL demo data (120 learners, 10 instructors, ...)
npm run dev                   # http://localhost:5000  (health: /api/health)
```
Generate a JWT secret with:
`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

### 1.3 Analytics engine
```powershell
# from the repository root (a virtual environment is recommended)
python -m pip install -r analytics/requirements.txt
```
If Python is not on PATH as `python` (Windows) / `python3`, set `ANALYTICS_PYTHON`
in `Backend/.env`, e.g. `ANALYTICS_PYTHON=..\.venv\Scripts\python.exe`.

### 1.4 Frontend
```powershell
cd frontend
npm install
npm run dev                   # http://localhost:5173 (proxies /api to :5000)
```

### 1.5 Sign in
* **Fresh database:** open `http://localhost:5173/admin-register` to create the
  first Admin. That page closes once an Admin exists; further Admin and Staff
  accounts are created under **Settings → Users & roles**.
* **Demo data:** every seeded account uses the password in `SEED_DEMO_PASSWORD`
  (default `FirstGear@123`), e.g. `admin1@gearup360.demo`,
  `staff2@gearup360.demo`, `instructor1@gearup360.demo`,
  `learner001@example.test`. Set `VITE_SHOW_DEMO_ACCOUNTS=true` in
  `frontend/.env.local` for one-click email fill on the login page.
  Never load demo data into production; the seeder refuses to run when `NODE_ENV=production`.

---

## 2. Features

### Payments
* Course fee per enrollment (agreed price), **partial payments**, automatic
  **outstanding balance** and enrollment payment status (Unpaid / Partially paid / Paid).
* Methods: **UPI, card, cash**. Office staff record desk payments; learners pay
  online through **Razorpay Checkout**.
* Statuses **Pending, Successful, Failed, Refunded**; every payment has a
  unique **transaction ID** and timestamps, and successful ones get a **receipt
  number** and a downloadable **PDF receipt**.
* **No overpayment:** amounts above the outstanding balance are rejected; pending
  online checkouts reserve their amount until they finish or expire (30 min).
* **No duplicates:** every submission carries an idempotency key; gateway payment
  IDs and webhook event IDs are unique.
* **Server-side verification only:** an online payment becomes successful only
  after the backend verifies the Razorpay signature and cross-checks order,
  amount and status with the gateway (or via the signed webhook). The browser
  can never mark a payment successful.
* Admin overview (totals, monthly collections, by method), transaction history
  with filters, outstanding balances, and admin-only refunds (via Razorpay for
  gateway payments).

### Lessons
* Admin/Staff schedule, reschedule, reassign and cancel lessons. Cancellations
  within 24 h are recorded as late.
* Server-enforced rules: no overlapping lessons for a **learner, instructor or
  vehicle**; instructor must be active and qualified (LMV = car, MCWG = two-wheeler);
  vehicle in service and matching the course; lessons left on the enrollment;
  15-240 minutes within operating hours; future start. Checks run in a locked
  transaction, with PostgreSQL exclusion constraints as a second line of defence.
* Instructors see their lessons, mark them **completed** (after start) or record a
  **learner absence**, and add notes, feedback and 1-5 skill assessments.
* Learners see upcoming, completed and cancelled lessons with date/time,
  instructor, vehicle, type, duration, status and instructor feedback; they can
  cancel their own upcoming lessons and rate completed ones.

### Licence application status
A single field on each learner: **Not Applied, Applied, Approved, Rejected**.
Admin/Staff update it from the learner profile; learners see it on *Licence Status*.

### Guided experience
* A role-specific welcome tour on first sign-in, plus short guides the first
  time a user opens key workflows (register/enrol, scheduling, payments,
  analytics, instructor lessons, learner payments).
* Progress is saved per user on the server. Tours can be closed at any time,
  replayed with the **Guide** button on each page, and reset under
  **Help & Guides** or **Settings → Walkthrough & help**.
* `?` help icons and tooltips on important fields, filters and actions.

### FirstGear Intelligence
See [analytics/README.md](analytics/README.md). The Admin sees the leaderboard, comparisons,
school statistics (completion, ratings, licence approvals), trends,
recommendations, methodology and CSV export. Instructors see only their own
performance, with anonymous school averages. Learners and Staff have no access.
Scores are never invented: thin evidence is shown as *Not scored* / *Unranked*.

### Also included
Learner registration and enrollment, primary-instructor assignment, instructor
management, course catalogue, fleet (vehicles, maintenance with automatic
in-service status, document expiry), and leave / absence requests with admin
approval (showing lessons affected by approved dates).

### Removed
* **Licence tracking** (dashboard, tracking pages, test-date workflow): replaced
  by the simple status above. Existing licence records were mapped into it by
  migration 001 (PASS→Approved, FAIL→Rejected, PENDING→Applied, NOT_BOOKED→Not Applied).
* **Staff attendance** (navigation, pages, dashboard cards, analytics factor).
  The instructor's separate "learner attendance" register is replaced by lesson
  status (Completed / Learner absent).
* The `licences` and `instructor_attendance` tables are **kept, read-only and
  marked deprecated**, so no data is lost. Dropping them is a separate,
  irreversible step that needs an explicit decision.

---

## 3. Roles and permissions

All rules are enforced by the API (`Backend/middleware/auth.js` plus per-route
ownership checks). The UI hides what a role cannot use, but that is not the
security boundary. Tokens carry only the user id; each request re-loads the
account, so deactivation, role changes, password changes and sign-out take
effect immediately.

| Capability | Admin | Staff | Instructor | Learner |
|---|:-:|:-:|:-:|:-:|
| Dashboards | School | School | Own | Own |
| Learners: create / edit / enrol / licence status | ✓ | ✓ | Assigned learners (read-only, no finances) | Own profile |
| Instructors: create / edit | ✓ | read | Own profile | – |
| Courses: create / edit / delete | ✓ | read | – | public catalogue |
| Lessons: schedule / reschedule / cancel | ✓ | ✓ | – | cancel own upcoming |
| Lessons: complete / absent / notes & skills | ✓ | ✓ | Own lessons | – |
| Rate a completed lesson | – | – | – | Own lessons |
| Payments: record desk payments, balances | ✓ | ✓ | – | Own history + pay online |
| Refunds | ✓ | – | – | – |
| Fleet, maintenance, documents | ✓ | read | – | – |
| Leave: request | – | ✓ | ✓ | absence notices |
| Leave: approve / reject | ✓ | – | – | – |
| FirstGear Intelligence | All instructors | – | Own performance only | – |
| Users & roles | ✓ | – | – | – |

---

## 4. Payment gateway setup (Razorpay)

1. Create a Razorpay account and switch the dashboard to **Test mode**.
2. *Settings → API Keys → Generate key*; put `RAZORPAY_KEY_ID` (`rzp_test_...`) and
   `RAZORPAY_KEY_SECRET` in `Backend/.env`.
3. *Settings → Webhooks → Add*: URL `https://<your-api-host>/api/payments/webhooks/razorpay`,
   events `payment.captured`, `payment.failed`, `order.paid`; copy the secret to
   `RAZORPAY_WEBHOOK_SECRET`. (Webhooks need a public URL; locally the checkout
   callback still verifies payments.)
4. Restart the backend. The Payments page then opens Razorpay Checkout for UPI/card.

Without keys, `PAYMENT_DEV_MODE=true` enables a **development sandbox** that is
clearly labelled in the UI, simulates the gateway with a server-signed result, and
is disabled whenever `NODE_ENV=production`. With neither configured, online
payment is unavailable and the UI asks learners to pay at the office.

---

## 5. Testing

```powershell
# Backend: API + database integration tests (needs a throw-away database)
createdb -U postgres firstgear_test
cd Backend
$env:TEST_DATABASE_URL="postgresql://postgres:<pw>@localhost:5432/firstgear_test"; npm test
npm run lint                       # syntax check of every backend file
npm run db:verify                  # schema, seed and constraint checks

# Analytics
python -m pytest analytics/tests   # from the repository root

# Frontend
cd frontend
npm run typecheck
npm run build
```
The backend tests rebuild `firstgear_test` from scratch (migrations + demo seed)
and cover authentication, role restrictions and ownership, scheduling conflicts
(including concurrent double-booking), lesson status rules, payment workflows
(idempotency, overpayment, signature verification, refunds, receipts), licence
status, leave, analytics access and walkthrough state.

---

## 6. Project structure

```text
Backend/
  app.js, server.js            Express app and entry point (auto-migrates outside production)
  config/db.js                 pg pool, transactions, school time zone
  middleware/                  auth (JWT + roles), errors, rate limiting
  routes/                      auth, users, learners, instructors, courses, enrollments,
                               lessons, payments, fleet, leave, dashboard, analytics, me
  services/                    lesson rules, payment service/providers/receipts, analytics bridge
  database/migrations/         000_baseline, 001_core_workflows, 002_leave_requests
  database/migrate.js          migration runner (checksummed, transactional)
  database/seed.js, backfill.sql  demo data loader
  tests/                       node:test integration suite
frontend/src/
  lib/                         API client, formatting, checkout
  pages/, components/          role pages and shared UI
  walkthrough/                 guided tours (driver.js)
analytics/
  app/services/instructor_performance.py   scoring engine
  app/cli.py                               JSON bridge used by the backend
  tests/                                   pytest/unittest suite
database/                      original design package (ER diagrams, SQL query demos, docs)
```

`database/` is the earlier standalone 23-table design and query portfolio. The
running application's schema is defined by `Backend/database/migrations/`.

---

## 7. Migrations and existing data

`npm run db:migrate` is forward-only and non-destructive. It records every applied
file with a checksum in `schema_migrations`. Databases created earlier with
`npm run db:schema` are upgraded in place: the baseline is idempotent, and
migration 001 backfills licence status, primary instructors, transaction IDs,
receipts, enrollment payment status, lesson links and vehicle insurance documents.
See [Backend/docs/DATABASE_SETUP.md](Backend/docs/DATABASE_SETUP.md).

**Project:** FirstGear Driving School Management System
**Repository:** https://github.com/Rukshana-S/-FirstGear-Driving-School
