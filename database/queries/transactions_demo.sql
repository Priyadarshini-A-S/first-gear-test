-- =============================================================================
-- FirstGear - Driving School Management ERP
-- File: database/queries/transactions_demo.sql
-- Purpose: Demonstrate ACID transactions, SAVEPOINT, ROLLBACK, and
--          PostgreSQL exclusion-constraint conflict safety.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. PAYMENT TRANSACTION (Atomic payment recording + rollback on invalid state)
-- -----------------------------------------------------------------------------
BEGIN;

-- Lock the parent enrollment row to prevent concurrent over-payment race conditions
SELECT enrollment_id, learner_id, agreed_price
FROM enrollments
WHERE enrollment_status = 'ACTIVE'
LIMIT 1
FOR UPDATE;

-- Example using SAVEPOINT: if a duplicate transaction_reference occurs, roll back
-- only to the savepoint without losing the outer transaction.
SAVEPOINT sp_payment_attempt;

INSERT INTO payments (
    learner_id, enrollment_id, amount, payment_method, payment_status, transaction_reference
)
SELECT
    e.learner_id,
    e.enrollment_id,
    1000.00,
    'UPI',
    'SUCCESS',
    'TXN-DEMO-ACID-001'
FROM enrollments e
WHERE e.enrollment_status = 'ACTIVE'
LIMIT 1;

-- Roll back demo so seed counts remain exact (2,793 rows)
ROLLBACK;

-- -----------------------------------------------------------------------------
-- 2. BOOKING CONFLICT & CONCURRENCY SAFETY (GiST Exclusion Constraint Demo)
-- -----------------------------------------------------------------------------
-- Because `excl_bookings_instructor_overlap` and `excl_bookings_vehicle_overlap`
-- are enforced inside PostgreSQL using GiST index locking, two concurrent
-- transactions attempting to book the same instructor or vehicle for overlapping
-- tstzrange intervals CANNOT both commit: the second transaction blocks until
-- the first commits, and then raises SQLSTATE 23P01 (exclusion_violation).
BEGIN;

INSERT INTO bookings (
    learner_id, instructor_id, vehicle_id, start_time, end_time, booking_status
)
SELECT
    (SELECT learner_id FROM learners LIMIT 1),
    (SELECT instructor_id FROM instructors LIMIT 1),
    (SELECT vehicle_id FROM vehicles WHERE vehicle_status = 'AVAILABLE' LIMIT 1),
    TIMESTAMPTZ '2027-03-01 09:00:00+00',
    TIMESTAMPTZ '2027-03-01 10:00:00+00',
    'CONFIRMED';

ROLLBACK;

-- -----------------------------------------------------------------------------
-- 3. PAYROLL TRANSACTION (Atomic calculation + duplicate-period protection)
-- -----------------------------------------------------------------------------
BEGIN;

INSERT INTO payroll (
    instructor_id, pay_period_start, pay_period_end,
    regular_hours, overtime_hours, hourly_rate, overtime_rate,
    bonus_amount, deduction_amount, gross_amount, net_amount, payment_status
)
SELECT
    instructor_id,
    DATE '2026-12-01',
    DATE '2026-12-31',
    160.00,
    5.00,
    200.00,
    300.00,
    500.00,
    400.00,
    ROUND((160.00 * 200.00) + (5.00 * 300.00) + 500.00, 2),
    ROUND((160.00 * 200.00) + (5.00 * 300.00) + 500.00, 2) - 400.00,
    'PROCESSED'
FROM instructors
LIMIT 1;

ROLLBACK;
