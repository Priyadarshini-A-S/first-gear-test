-- ============================================================================
-- 001_core_workflows.sql
-- Non-destructive migration that adds the columns and tables needed for:
--   * accounts (active flag, session invalidation, walkthrough state)
--   * simple learner licence application status (replaces licence tracking)
--   * lesson management (lesson type, notes, cancellation, no-show)
--   * payment workflow (pending/refunded, transaction ids, idempotency, receipts)
--   * fleet details, vehicle documents and richer maintenance records
-- Existing rows are preserved and backfilled. Nothing is dropped.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- USERS
-- ----------------------------------------------------------------------------
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS walkthrough_state JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;
CREATE UNIQUE INDEX IF NOT EXISTS uq_users_email_lower ON users (LOWER(email));

-- ----------------------------------------------------------------------------
-- LEARNERS: simple licence application status + primary instructor
-- ----------------------------------------------------------------------------
ALTER TABLE learners ADD COLUMN IF NOT EXISTS licence_status TEXT NOT NULL DEFAULT 'NOT_APPLIED';
ALTER TABLE learners ADD COLUMN IF NOT EXISTS licence_status_updated_at TIMESTAMPTZ;
ALTER TABLE learners ADD COLUMN IF NOT EXISTS primary_instructor_id UUID REFERENCES instructors(id) ON DELETE SET NULL;

ALTER TABLE learners DROP CONSTRAINT IF EXISTS learners_licence_status_check;
ALTER TABLE learners ADD CONSTRAINT learners_licence_status_check
  CHECK (licence_status IN ('NOT_APPLIED', 'APPLIED', 'APPROVED', 'REJECTED'));

-- Backfill from the legacy licences table (latest record per learner wins).
-- PASS -> APPROVED, FAIL -> REJECTED, PENDING -> APPLIED, NOT_BOOKED -> NOT_APPLIED.
UPDATE learners l
SET licence_status = CASE x.test_result
                       WHEN 'PASS' THEN 'APPROVED'
                       WHEN 'FAIL' THEN 'REJECTED'
                       WHEN 'PENDING' THEN 'APPLIED'
                       ELSE 'NOT_APPLIED'
                     END,
    licence_status_updated_at = COALESCE(x.updated_at, NOW())
FROM (
  SELECT DISTINCT ON (learner_id) learner_id, test_result, updated_at
  FROM licences
  ORDER BY learner_id, COALESCE(test_date, issue_date, created_at::date) DESC NULLS LAST, created_at DESC
) x
WHERE x.learner_id = l.id
  AND l.licence_status_updated_at IS NULL;

-- Primary instructor backfill: the instructor who delivered most lessons.
UPDATE learners l
SET primary_instructor_id = x.instructor_id
FROM (
  SELECT DISTINCT ON (learner_id) learner_id, instructor_id
  FROM bookings
  WHERE status NOT IN ('CANCELLED_EARLY', 'CANCELLED_LATE')
  GROUP BY learner_id, instructor_id
  ORDER BY learner_id, COUNT(*) DESC, instructor_id
) x
WHERE x.learner_id = l.id AND l.primary_instructor_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_learners_licence_status ON learners(licence_status);
CREATE INDEX IF NOT EXISTS idx_learners_primary_instructor ON learners(primary_instructor_id);

COMMENT ON TABLE licences IS
  'DEPRECATED: legacy licence-tracking records. Superseded by learners.licence_status '
  '(migration 001). Kept read-only for data preservation; not used by the application.';
COMMENT ON TABLE instructor_attendance IS
  'DEPRECATED: staff attendance was removed from the product (migration 001). '
  'Kept for data preservation only; not read or written by the application.';

-- ----------------------------------------------------------------------------
-- ENROLLMENTS: payment status kept in sync by the payment service
-- ----------------------------------------------------------------------------
ALTER TABLE enrollments ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'UNPAID';
ALTER TABLE enrollments DROP CONSTRAINT IF EXISTS enrollments_payment_status_check;
ALTER TABLE enrollments ADD CONSTRAINT enrollments_payment_status_check
  CHECK (payment_status IN ('UNPAID', 'PARTIAL', 'PAID'));
CREATE UNIQUE INDEX IF NOT EXISTS uq_enrollments_active_course
  ON enrollments(learner_id, course_id) WHERE status IN ('ACTIVE', 'PAUSED');

-- ----------------------------------------------------------------------------
-- BOOKINGS (lessons)
-- ----------------------------------------------------------------------------
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS enrollment_id UUID REFERENCES enrollments(id) ON DELETE RESTRICT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS lesson_type TEXT NOT NULL DEFAULT 'PRACTICAL';
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS notes TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS cancellation_reason TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS cancelled_by UUID REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_lesson_type_check;
ALTER TABLE bookings ADD CONSTRAINT bookings_lesson_type_check
  CHECK (lesson_type IN ('PRACTICAL', 'THEORY', 'MOCK_TEST', 'ASSESSMENT'));

-- NO_SHOW: learner did not attend (replaces the instructor's separate
-- browser-only "learner attendance" register).
ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_status_check;
ALTER TABLE bookings ADD CONSTRAINT bookings_status_check
  CHECK (status IN ('SCHEDULED', 'COMPLETED', 'CANCELLED_EARLY', 'CANCELLED_LATE', 'NO_SHOW'));

-- Link existing lessons to the learner's enrollment where unambiguous.
UPDATE bookings b
SET enrollment_id = e.id
FROM enrollments e
WHERE b.enrollment_id IS NULL
  AND e.learner_id = b.learner_id
  AND (SELECT COUNT(*) FROM enrollments e2 WHERE e2.learner_id = b.learner_id) = 1;

UPDATE bookings SET completed_at = end_at
WHERE status = 'COMPLETED' AND completed_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_bookings_enrollment ON bookings(enrollment_id);
CREATE INDEX IF NOT EXISTS idx_bookings_start ON bookings(start_at);

-- Database-level overlap protection (defence in depth; the API also checks
-- inside a locked transaction). Requires btree_gist; skipped with a notice if
-- the connecting role may not create extensions.
DO $$
BEGIN
  BEGIN
    CREATE EXTENSION IF NOT EXISTS btree_gist;
  EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'btree_gist unavailable (insufficient privilege); relying on API-level conflict checks.';
  END;

  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'btree_gist') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ex_bookings_instructor_overlap') THEN
      ALTER TABLE bookings ADD CONSTRAINT ex_bookings_instructor_overlap
        EXCLUDE USING gist (instructor_id WITH =, tsrange(start_at, end_at) WITH &&)
        WHERE (status IN ('SCHEDULED', 'COMPLETED', 'NO_SHOW'));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ex_bookings_learner_overlap') THEN
      ALTER TABLE bookings ADD CONSTRAINT ex_bookings_learner_overlap
        EXCLUDE USING gist (learner_id WITH =, tsrange(start_at, end_at) WITH &&)
        WHERE (status IN ('SCHEDULED', 'COMPLETED', 'NO_SHOW'));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ex_bookings_vehicle_overlap') THEN
      ALTER TABLE bookings ADD CONSTRAINT ex_bookings_vehicle_overlap
        EXCLUDE USING gist (vehicle_id WITH =, tsrange(start_at, end_at) WITH &&)
        WHERE (status IN ('SCHEDULED', 'COMPLETED', 'NO_SHOW'));
    END IF;
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- LESSON RECORDS: progress notes; learner feedback stays in learner_feedback
-- ----------------------------------------------------------------------------
ALTER TABLE lesson_records ADD COLUMN IF NOT EXISTS progress_notes TEXT;

-- ----------------------------------------------------------------------------
-- PAYMENTS
-- ----------------------------------------------------------------------------
ALTER TABLE payments ADD COLUMN IF NOT EXISTS transaction_id TEXT;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS provider TEXT NOT NULL DEFAULT 'LEGACY';
ALTER TABLE payments ADD COLUMN IF NOT EXISTS provider_order_id TEXT;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS provider_payment_id TEXT;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS idempotency_key TEXT;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS receipt_number TEXT;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS failure_reason TEXT;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS refund_reason TEXT;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS refunded_at TIMESTAMPTZ;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS provider_refund_id TEXT;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS recorded_by UUID REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS notes TEXT;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;

ALTER TABLE payments DROP CONSTRAINT IF EXISTS payments_status_check;
ALTER TABLE payments ADD CONSTRAINT payments_status_check
  CHECK (status IN ('PENDING', 'SUCCESS', 'FAILED', 'REFUNDED'));
ALTER TABLE payments DROP CONSTRAINT IF EXISTS payments_provider_check;
ALTER TABLE payments ADD CONSTRAINT payments_provider_check
  CHECK (provider IN ('LEGACY', 'OFFLINE', 'RAZORPAY', 'DEV_SANDBOX'));

UPDATE payments
SET transaction_id = 'FG-LEGACY-' || UPPER(SUBSTRING(REPLACE(id::text, '-', '') FROM 1 FOR 12))
WHERE transaction_id IS NULL;
UPDATE payments
SET receipt_number = 'RCPT-LEGACY-' || UPPER(SUBSTRING(REPLACE(id::text, '-', '') FROM 1 FOR 12))
WHERE receipt_number IS NULL AND status = 'SUCCESS';
UPDATE payments SET completed_at = payment_date
WHERE completed_at IS NULL AND status IN ('SUCCESS', 'FAILED');

ALTER TABLE payments ALTER COLUMN transaction_id SET DEFAULT
  ('FG-TXN-' || UPPER(SUBSTRING(REPLACE(gen_random_uuid()::text, '-', '') FROM 1 FOR 16)));
ALTER TABLE payments ALTER COLUMN transaction_id SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_payments_transaction_id ON payments(transaction_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_payments_provider_order ON payments(provider_order_id) WHERE provider_order_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_payments_provider_payment ON payments(provider_payment_id) WHERE provider_payment_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_payments_idempotency ON payments(idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_payments_receipt ON payments(receipt_number) WHERE receipt_number IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);

-- Audit trail of gateway callbacks/webhooks and manual actions.
CREATE TABLE IF NOT EXISTS payment_events (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id  UUID REFERENCES payments(id) ON DELETE CASCADE,
  event_type  TEXT NOT NULL,
  provider_event_id TEXT,
  payload     JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_payment_events_provider_event
  ON payment_events(provider_event_id) WHERE provider_event_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_payment_events_payment ON payment_events(payment_id);

-- Backfill enrollment payment_status from successful payments.
UPDATE enrollments e
SET payment_status = CASE
    WHEN COALESCE(p.paid, 0) <= 0 THEN 'UNPAID'
    WHEN COALESCE(p.paid, 0) >= e.agreed_price THEN 'PAID'
    ELSE 'PARTIAL'
  END
FROM (
  SELECT e2.id, SUM(pay.amount) FILTER (WHERE pay.status = 'SUCCESS') AS paid
  FROM enrollments e2 LEFT JOIN payments pay ON pay.enrollment_id = e2.id
  GROUP BY e2.id
) p
WHERE p.id = e.id;

-- ----------------------------------------------------------------------------
-- VEHICLES / FLEET
-- ----------------------------------------------------------------------------
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS manufacturer TEXT;
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS manufacturing_year INTEGER;
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS fuel_type TEXT;
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS transmission TEXT;
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS purchase_date DATE;
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS odometer_reading INTEGER;
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS insurance_provider TEXT;
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS notes TEXT;

ALTER TABLE vehicles DROP CONSTRAINT IF EXISTS vehicles_status_check;
ALTER TABLE vehicles ADD CONSTRAINT vehicles_status_check
  CHECK (status IN ('IN_SERVICE', 'MAINTENANCE', 'OUT_OF_SERVICE', 'RETIRED'));
ALTER TABLE vehicles DROP CONSTRAINT IF EXISTS vehicles_fuel_type_check;
ALTER TABLE vehicles ADD CONSTRAINT vehicles_fuel_type_check
  CHECK (fuel_type IS NULL OR fuel_type IN ('PETROL', 'DIESEL', 'ELECTRIC', 'CNG', 'HYBRID'));
ALTER TABLE vehicles DROP CONSTRAINT IF EXISTS vehicles_transmission_check;
ALTER TABLE vehicles ADD CONSTRAINT vehicles_transmission_check
  CHECK (transmission IS NULL OR transmission IN ('MANUAL', 'AUTOMATIC'));
ALTER TABLE vehicles DROP CONSTRAINT IF EXISTS vehicles_odometer_check;
ALTER TABLE vehicles ADD CONSTRAINT vehicles_odometer_check
  CHECK (odometer_reading IS NULL OR odometer_reading >= 0);

ALTER TABLE maintenance ADD COLUMN IF NOT EXISTS maintenance_type TEXT NOT NULL DEFAULT 'GENERAL_REPAIR';
ALTER TABLE maintenance ADD COLUMN IF NOT EXISTS service_provider TEXT;
ALTER TABLE maintenance ADD COLUMN IF NOT EXISTS expected_completion_date DATE;
ALTER TABLE maintenance ADD COLUMN IF NOT EXISTS completed_date DATE;
ALTER TABLE maintenance ADD COLUMN IF NOT EXISTS odometer_reading INTEGER;
ALTER TABLE maintenance ADD COLUMN IF NOT EXISTS next_service_date DATE;
ALTER TABLE maintenance ADD COLUMN IF NOT EXISTS remarks TEXT;
ALTER TABLE maintenance DROP CONSTRAINT IF EXISTS maintenance_status_check;
ALTER TABLE maintenance ADD CONSTRAINT maintenance_status_check
  CHECK (status IN ('SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'));
ALTER TABLE maintenance DROP CONSTRAINT IF EXISTS maintenance_type_check;
ALTER TABLE maintenance ADD CONSTRAINT maintenance_type_check
  CHECK (maintenance_type IN ('PERIODIC_SERVICE', 'OIL_CHANGE', 'BRAKE_REPAIR', 'TYRE_REPLACEMENT',
                              'ENGINE_REPAIR', 'GENERAL_REPAIR', 'OTHER'));

CREATE TABLE IF NOT EXISTS vehicle_documents (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id      UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  document_type   TEXT NOT NULL CHECK (document_type IN ('INSURANCE', 'REGISTRATION', 'PUC', 'FITNESS', 'PERMIT', 'OTHER')),
  document_number TEXT NOT NULL,
  issue_date      DATE,
  expiry_date     DATE,
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (issue_date IS NULL OR expiry_date IS NULL OR expiry_date >= issue_date),
  UNIQUE (vehicle_id, document_type, document_number)
);
CREATE INDEX IF NOT EXISTS idx_vehicle_documents_expiry ON vehicle_documents(expiry_date);

-- Seed an insurance document per vehicle from the existing insurance_expiry column.
INSERT INTO vehicle_documents (vehicle_id, document_type, document_number, expiry_date, notes)
SELECT v.id, 'INSURANCE', 'INS-' || v.registration_number, v.insurance_expiry,
       'Created from vehicles.insurance_expiry during migration 001'
FROM vehicles v
ON CONFLICT DO NOTHING;
