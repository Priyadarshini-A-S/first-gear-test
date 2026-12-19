-- =============================================================================
-- FirstGear - Driving School Management ERP
-- File: database/schema/indexes.sql
-- Purpose: Targeted B-tree indexes for foreign keys, lookups, scheduling,
--          payment reporting, and analytics dashboards.
-- =============================================================================

-- Users & RBAC
CREATE INDEX IF NOT EXISTS idx_users_role_id        ON users(role_id);
CREATE INDEX IF NOT EXISTS idx_users_account_status ON users(account_status);

-- Enquiries & Enrollments
CREATE INDEX IF NOT EXISTS idx_enquiries_course_status ON enquiries(course_id, enquiry_status);
CREATE INDEX IF NOT EXISTS idx_enrollments_learner_id    ON enrollments(learner_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_course_id     ON enrollments(course_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_status        ON enrollments(enrollment_status);

-- Bookings (high-frequency scheduling & conflict queries)
CREATE INDEX IF NOT EXISTS idx_bookings_learner_id     ON bookings(learner_id);
CREATE INDEX IF NOT EXISTS idx_bookings_instructor_id  ON bookings(instructor_id);
CREATE INDEX IF NOT EXISTS idx_bookings_vehicle_id     ON bookings(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_bookings_status_start   ON bookings(booking_status, start_time);

-- Lesson records & feedback
CREATE INDEX IF NOT EXISTS idx_lesson_records_instructor ON lesson_records(instructor_id);
CREATE INDEX IF NOT EXISTS idx_feedback_instructor_id    ON learner_feedback(instructor_id);
CREATE INDEX IF NOT EXISTS idx_feedback_learner_id       ON learner_feedback(learner_id);

-- Payments & Invoices (revenue & overdue reporting)
CREATE INDEX IF NOT EXISTS idx_payments_learner_id       ON payments(learner_id);
CREATE INDEX IF NOT EXISTS idx_payments_enrollment_id    ON payments(enrollment_id);
CREATE INDEX IF NOT EXISTS idx_payments_status_date      ON payments(payment_status, payment_date);
CREATE INDEX IF NOT EXISTS idx_invoices_enrollment_id    ON invoices(enrollment_id);
CREATE INDEX IF NOT EXISTS idx_invoices_status_due_date  ON invoices(invoice_status, due_date);

-- Licences, Documents & Test Results
CREATE INDEX IF NOT EXISTS idx_licences_learner_id       ON licences(learner_id);
CREATE INDEX IF NOT EXISTS idx_documents_learner_status  ON documents(learner_id, verification_status);
CREATE INDEX IF NOT EXISTS idx_test_results_learner_id   ON test_results(learner_id);
CREATE INDEX IF NOT EXISTS idx_test_results_licence_id   ON test_results(licence_id);

-- Fleet, Maintenance, Expenses & Fines
CREATE INDEX IF NOT EXISTS idx_vehicles_status           ON vehicles(vehicle_status);
CREATE INDEX IF NOT EXISTS idx_maintenance_vehicle_date  ON maintenance(vehicle_id, service_date);
CREATE INDEX IF NOT EXISTS idx_expenses_vehicle_date     ON vehicle_expenses(vehicle_id, expense_date);
CREATE INDEX IF NOT EXISTS idx_fines_vehicle_id          ON traffic_fines(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_fines_instructor_id       ON traffic_fines(instructor_id);

-- Instructor Attendance & Payroll
CREATE INDEX IF NOT EXISTS idx_attendance_instructor_date ON instructor_attendance(instructor_id, attendance_date);
CREATE INDEX IF NOT EXISTS idx_payroll_instructor_period  ON payroll(instructor_id, pay_period_start, pay_period_end);
