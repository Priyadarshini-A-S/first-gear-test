-- database/backfill.sql
-- Idempotent derivation of the columns added in migration 001 for rows that were
-- imported/created without them (used by seed.js after the CSV import).
-- Only fills values that are still empty; never overwrites application data.

-- Licence application status from the legacy licences table.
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
WHERE x.learner_id = l.id AND l.licence_status_updated_at IS NULL;

-- Primary instructor = instructor who delivered most (non-cancelled) lessons.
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

-- Link lessons to the learner's enrollment when there is exactly one.
UPDATE bookings b
SET enrollment_id = e.id
FROM enrollments e
WHERE b.enrollment_id IS NULL
  AND e.learner_id = b.learner_id
  AND (SELECT COUNT(*) FROM enrollments e2 WHERE e2.learner_id = b.learner_id) = 1;

UPDATE bookings SET completed_at = end_at WHERE status = 'COMPLETED' AND completed_at IS NULL;

-- Payments: receipts and completion timestamps for legacy rows.
UPDATE payments
SET receipt_number = 'RCPT-LEGACY-' || UPPER(SUBSTRING(REPLACE(id::text, '-', '') FROM 1 FOR 12))
WHERE receipt_number IS NULL AND status = 'SUCCESS';
UPDATE payments SET completed_at = payment_date
WHERE completed_at IS NULL AND status IN ('SUCCESS', 'FAILED');

-- Enrollment payment status from successful payments.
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

-- One insurance document per vehicle from vehicles.insurance_expiry.
INSERT INTO vehicle_documents (vehicle_id, document_type, document_number, expiry_date, notes)
SELECT v.id, 'INSURANCE', 'INS-' || v.registration_number, v.insurance_expiry,
       'Created from vehicles.insurance_expiry'
FROM vehicles v
WHERE NOT EXISTS (SELECT 1 FROM vehicle_documents d WHERE d.vehicle_id = v.id AND d.document_type = 'INSURANCE')
ON CONFLICT DO NOTHING;
