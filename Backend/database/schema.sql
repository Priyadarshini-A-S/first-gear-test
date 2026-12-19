-- ============================================================================
-- FirstGear / GearUp 360 — PostgreSQL MVP Schema (Option B: 16 Group A Tables)
-- ============================================================================
-- Source of truth: The 16 coherent UUID-based CSV files in analytics/data/raw/
-- Excluded: The 7 incompatible integer-ID sample CSVs (roles, documents,
--           invoices, payroll, test_results, traffic_fines, vehicle_expenses).
--
-- Notes:
-- - Uses PostgreSQL built-in gen_random_uuid() (available natively in PG 13+).
-- - Does NOT include enrollment_id on bookings (kept strictly aligned with CSV).
-- - Adds created_at / updated_at audit columns with DEFAULT CURRENT_TIMESTAMP
--   where appropriate. CSV imports list explicit columns, so original CSVs
--   import cleanly without modification.
-- - Safe to re-run (uses IF NOT EXISTS).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. USERS (Authentication & Role-Based Access)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('ADMIN', 'STAFF', 'INSTRUCTOR', 'LEARNER')),
  phone         TEXT NOT NULL UNIQUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ----------------------------------------------------------------------------
-- 2. LEARNERS (1:1 profile linked to users)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS learners (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE RESTRICT,
  dob            DATE NOT NULL,
  address        TEXT NOT NULL,
  guardian_name  TEXT,
  guardian_phone TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ----------------------------------------------------------------------------
-- 3. INSTRUCTORS (1:1 profile linked to users)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS instructors (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE RESTRICT,
  gender        TEXT CHECK (gender IN ('MALE', 'FEMALE')),
  qualification TEXT NOT NULL, -- e.g. 'LMV', 'MCWG', 'LMV,MCWG'
  status        TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'ON_LEAVE')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ----------------------------------------------------------------------------
-- 4. COURSES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS courses (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name            TEXT NOT NULL UNIQUE,
  price           NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
  vehicle_type    TEXT NOT NULL CHECK (vehicle_type IN ('CAR', 'TWO_WHEELER')),
  total_lessons   INTEGER NOT NULL CHECK (total_lessons > 0),
  lesson_duration INTEGER NOT NULL CHECK (lesson_duration > 0), -- minutes
  created_at      TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ----------------------------------------------------------------------------
-- 5. ENQUIRIES (Lead / prospect tracking)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS enquiries (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name       TEXT NOT NULL,
  phone      TEXT NOT NULL,
  course_id  UUID NOT NULL REFERENCES courses(id) ON DELETE RESTRICT,
  source     TEXT NOT NULL CHECK (source IN ('CALL', 'REFERRAL', 'WALK_IN', 'WEBSITE', 'WHATSAPP')),
  status     TEXT NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW', 'CONTACTED', 'TRIAL_BOOKED', 'CONVERTED', 'LOST')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ----------------------------------------------------------------------------
-- 6. ENROLLMENTS (Learner enrolled in a course)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS enrollments (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id        UUID NOT NULL REFERENCES learners(id) ON DELETE RESTRICT,
  course_id         UUID NOT NULL REFERENCES courses(id) ON DELETE RESTRICT,
  enrolled_at       DATE NOT NULL DEFAULT CURRENT_DATE,
  total_lessons     INTEGER NOT NULL CHECK (total_lessons > 0),
  completed_lessons INTEGER NOT NULL DEFAULT 0 CHECK (completed_lessons >= 0 AND completed_lessons <= total_lessons),
  agreed_price      NUMERIC(10, 2) NOT NULL CHECK (agreed_price >= 0),
  status            TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'PAUSED', 'COMPLETED')),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ----------------------------------------------------------------------------
-- 7. VEHICLES (Fleet)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS vehicles (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_number TEXT NOT NULL UNIQUE,
  vehicle_type        TEXT NOT NULL CHECK (vehicle_type IN ('CAR', 'TWO_WHEELER')),
  model               TEXT NOT NULL,
  status              TEXT NOT NULL DEFAULT 'IN_SERVICE' CHECK (status IN ('IN_SERVICE', 'MAINTENANCE')),
  insurance_expiry    DATE NOT NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ----------------------------------------------------------------------------
-- 8. BOOKINGS (No enrollment_id column per Phase 3 decision)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bookings (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id    UUID NOT NULL REFERENCES learners(id) ON DELETE RESTRICT,
  instructor_id UUID NOT NULL REFERENCES instructors(id) ON DELETE RESTRICT,
  vehicle_id    UUID NOT NULL REFERENCES vehicles(id) ON DELETE RESTRICT,
  start_at      TIMESTAMP NOT NULL,
  end_at        TIMESTAMP NOT NULL CHECK (end_at > start_at),
  status        TEXT NOT NULL DEFAULT 'SCHEDULED' CHECK (status IN ('SCHEDULED', 'COMPLETED', 'CANCELLED_EARLY', 'CANCELLED_LATE')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ----------------------------------------------------------------------------
-- 9. LESSON_RECORDS (One record per completed booking)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS lesson_records (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id    UUID NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE RESTRICT,
  instructor_id UUID NOT NULL REFERENCES instructors(id) ON DELETE RESTRICT,
  topics        TEXT NOT NULL,
  skill_scores  JSONB NOT NULL, -- keys: vehicle_control, steering, road_awareness, parking (1-5)
  remarks       TEXT,
  rating        INTEGER CHECK (rating BETWEEN 1 AND 5),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ----------------------------------------------------------------------------
-- 10. PAYMENTS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payments (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id    UUID NOT NULL REFERENCES learners(id) ON DELETE RESTRICT,
  enrollment_id UUID NOT NULL REFERENCES enrollments(id) ON DELETE RESTRICT,
  amount        NUMERIC(10, 2) NOT NULL CHECK (amount > 0),
  method        TEXT NOT NULL CHECK (method IN ('CARD', 'CASH', 'UPI')),
  status        TEXT NOT NULL CHECK (status IN ('SUCCESS', 'FAILED')),
  payment_date  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ----------------------------------------------------------------------------
-- 11. LICENCES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS licences (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id     UUID NOT NULL REFERENCES learners(id) ON DELETE RESTRICT,
  licence_number TEXT NOT NULL UNIQUE,
  issue_date     DATE,
  expiry_date    DATE,
  test_date      DATE,
  test_result    TEXT NOT NULL DEFAULT 'NOT_BOOKED' CHECK (test_result IN ('NOT_BOOKED', 'PENDING', 'PASS', 'FAIL')),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (issue_date IS NULL OR expiry_date IS NULL OR expiry_date >= issue_date)
);

-- ----------------------------------------------------------------------------
-- 12. MAINTENANCE (Vehicle servicing & repairs)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS maintenance (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id   UUID NOT NULL REFERENCES vehicles(id) ON DELETE RESTRICT,
  description  TEXT NOT NULL,
  cost         NUMERIC(10, 2) NOT NULL CHECK (cost >= 0),
  service_date DATE NOT NULL,
  status       TEXT NOT NULL DEFAULT 'SCHEDULED' CHECK (status IN ('SCHEDULED', 'IN_PROGRESS', 'COMPLETED')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ----------------------------------------------------------------------------
-- 13. INSTRUCTOR_ANALYTICS_PROFILE (Analytics Add-on, 1:1 with instructors)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS instructor_analytics_profile (
  instructor_id        UUID PRIMARY KEY REFERENCES instructors(id) ON DELETE RESTRICT,
  monthly_salary       NUMERIC(10, 2) CHECK (monthly_salary >= 0),
  experience_years     INTEGER CHECK (experience_years >= 0),
  employment_status    TEXT NOT NULL CHECK (employment_status IN ('ACTIVE', 'ON_LEAVE')),
  weekly_working_hours INTEGER CHECK (weekly_working_hours > 0),
  joined_date          DATE NOT NULL,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ----------------------------------------------------------------------------
-- 14. INSTRUCTOR_ATTENDANCE (Analytics Add-on)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS instructor_attendance (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  instructor_id   UUID NOT NULL REFERENCES instructors(id) ON DELETE RESTRICT,
  attendance_date DATE NOT NULL,
  status          TEXT NOT NULL CHECK (status IN ('PRESENT', 'ABSENT', 'LEAVE', 'HALF_DAY')),
  check_in        TIME,
  check_out       TIME,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (instructor_id, attendance_date)
);

-- ----------------------------------------------------------------------------
-- 15. BOOKING_ACTUAL_TIMES (Analytics Add-on, 1:1 with bookings)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS booking_actual_times (
  booking_id              UUID PRIMARY KEY REFERENCES bookings(id) ON DELETE RESTRICT,
  actual_start_at         TIMESTAMP,
  actual_end_at           TIMESTAMP,
  actual_duration_minutes INTEGER CHECK (actual_duration_minutes >= 0),
  instructor_attended     BOOLEAN NOT NULL,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (actual_start_at IS NULL OR actual_end_at IS NULL OR actual_end_at >= actual_start_at)
);

-- ----------------------------------------------------------------------------
-- 16. LEARNER_FEEDBACK (Analytics Add-on, 1:1 with lesson_records & bookings)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS learner_feedback (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_record_id UUID NOT NULL UNIQUE REFERENCES lesson_records(id) ON DELETE RESTRICT,
  booking_id       UUID NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE RESTRICT,
  learner_id       UUID NOT NULL REFERENCES learners(id) ON DELETE RESTRICT,
  instructor_id    UUID NOT NULL REFERENCES instructors(id) ON DELETE RESTRICT,
  rating           INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  feedback_comment TEXT,
  submitted_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- INDEXES (Performance for lookups, dashboards, and booking conflict checks)
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_enquiries_status ON enquiries(status);
CREATE INDEX IF NOT EXISTS idx_enquiries_course_id ON enquiries(course_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_learner_id ON enrollments(learner_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_status ON enrollments(status);

-- Partial indexes ignore cancelled bookings during active conflict checks
CREATE INDEX IF NOT EXISTS idx_bookings_instructor_time
  ON bookings(instructor_id, start_at, end_at)
  WHERE status NOT IN ('CANCELLED_EARLY', 'CANCELLED_LATE');

CREATE INDEX IF NOT EXISTS idx_bookings_learner_time
  ON bookings(learner_id, start_at, end_at)
  WHERE status NOT IN ('CANCELLED_EARLY', 'CANCELLED_LATE');

CREATE INDEX IF NOT EXISTS idx_bookings_vehicle_time
  ON bookings(vehicle_id, start_at, end_at)
  WHERE status NOT IN ('CANCELLED_EARLY', 'CANCELLED_LATE');

CREATE INDEX IF NOT EXISTS idx_bookings_status_start ON bookings(status, start_at);
CREATE INDEX IF NOT EXISTS idx_lesson_records_instructor_id ON lesson_records(instructor_id);
CREATE INDEX IF NOT EXISTS idx_payments_enrollment_status ON payments(enrollment_id, status);
CREATE INDEX IF NOT EXISTS idx_payments_learner_id ON payments(learner_id);
CREATE INDEX IF NOT EXISTS idx_payments_date ON payments(payment_date);
CREATE INDEX IF NOT EXISTS idx_licences_learner_id ON licences(learner_id);
CREATE INDEX IF NOT EXISTS idx_maintenance_vehicle_status ON maintenance(vehicle_id, status);
CREATE INDEX IF NOT EXISTS idx_attendance_instructor_date ON instructor_attendance(instructor_id, attendance_date);
CREATE INDEX IF NOT EXISTS idx_feedback_instructor_id ON learner_feedback(instructor_id);
CREATE INDEX IF NOT EXISTS idx_feedback_learner_id ON learner_feedback(learner_id);
