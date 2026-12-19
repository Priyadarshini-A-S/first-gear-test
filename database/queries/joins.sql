-- =============================================================================
-- FirstGear - Driving School Management ERP
-- File: database/queries/joins.sql
-- Queries 7 to 12: Multi-table JOIN Queries
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Query 7: Learner enrollment details with course names
-- Business Question: What courses is each learner enrolled in, and what is their progress?
-- Expected Output: full_name, course_name, enrollment_date, agreed_price, completed_lessons, total_lessons, enrollment_status
-- ERP Usefulness: Core view for the Learner Profile & Enrollment tab.
-- -----------------------------------------------------------------------------
SELECT
    u.full_name AS learner_name,
    c.course_name,
    e.enrollment_date,
    e.agreed_price,
    e.completed_lessons,
    e.total_lessons,
    e.enrollment_status
FROM enrollments e
JOIN learners l ON l.learner_id = e.learner_id
JOIN users u ON u.user_id = l.user_id
JOIN courses c ON c.course_id = e.course_id
ORDER BY e.enrollment_date DESC, u.full_name;

-- -----------------------------------------------------------------------------
-- Query 8: Booking details with learner, instructor, and vehicle
-- Business Question: Who is driving with which instructor and vehicle for each booking?
-- Expected Output: booking_id, start_time, end_time, booking_status, learner_name, instructor_name, registration_number, model
-- ERP Usefulness: Powers the live Dispatch Calendar & Booking Detail modal.
-- -----------------------------------------------------------------------------
SELECT
    b.booking_id,
    b.start_time,
    b.end_time,
    b.booking_status,
    lu.full_name AS learner_name,
    iu.full_name AS instructor_name,
    v.registration_number,
    v.model AS vehicle_model
FROM bookings b
JOIN learners l ON l.learner_id = b.learner_id
JOIN users lu ON lu.user_id = l.user_id
JOIN instructors i ON i.instructor_id = b.instructor_id
JOIN users iu ON iu.user_id = i.user_id
JOIN vehicles v ON v.vehicle_id = b.vehicle_id
ORDER BY b.start_time DESC
LIMIT 50;

-- -----------------------------------------------------------------------------
-- Query 9: Instructor attendance with instructor details
-- Business Question: What is the daily attendance log for each instructor?
-- Expected Output: attendance_date, instructor_name, qualification, attendance_status, check_in_time, check_out_time
-- ERP Usefulness: Used by HR & Admin for daily shift verification and payroll prep.
-- -----------------------------------------------------------------------------
SELECT
    ia.attendance_date,
    u.full_name AS instructor_name,
    i.qualification,
    ia.attendance_status,
    ia.check_in_time,
    ia.check_out_time
FROM instructor_attendance ia
JOIN instructors i ON i.instructor_id = ia.instructor_id
JOIN users u ON u.user_id = i.user_id
ORDER BY ia.attendance_date DESC, u.full_name
LIMIT 50;

-- -----------------------------------------------------------------------------
-- Query 10: Learner feedback with instructor and lesson details
-- Business Question: What feedback and ratings did learners give for completed lessons?
-- Expected Output: submitted_at, learner_name, instructor_name, topics_covered, rating, feedback_comment
-- ERP Usefulness: Enables quality assurance & instructor coaching.
-- -----------------------------------------------------------------------------
SELECT
    lf.submitted_at,
    lu.full_name AS learner_name,
    iu.full_name AS instructor_name,
    lr.topics_covered,
    lf.rating,
    lf.feedback_comment
FROM learner_feedback lf
JOIN lesson_records lr ON lr.lesson_record_id = lf.lesson_record_id
JOIN learners l ON l.learner_id = lf.learner_id
JOIN users lu ON lu.user_id = l.user_id
JOIN instructors i ON i.instructor_id = lf.instructor_id
JOIN users iu ON iu.user_id = i.user_id
ORDER BY lf.submitted_at DESC
LIMIT 50;

-- -----------------------------------------------------------------------------
-- Query 11: Invoice details with enrollment and learner
-- Business Question: Which learners have invoices, and what are their GST & total breakdowns?
-- Expected Output: invoice_number, learner_name, course_name, school_fee, government_fee, gst_amount, total_amount, invoice_status
-- ERP Usefulness: Supports billing reconciliation and GST tax filing.
-- -----------------------------------------------------------------------------
SELECT
    inv.invoice_number,
    u.full_name AS learner_name,
    c.course_name,
    inv.issue_date,
    inv.due_date,
    inv.school_fee,
    inv.government_fee,
    inv.gst_amount,
    inv.total_amount,
    inv.invoice_status
FROM invoices inv
JOIN enrollments e ON e.enrollment_id = inv.enrollment_id
JOIN learners l ON l.learner_id = e.learner_id
JOIN users u ON u.user_id = l.user_id
JOIN courses c ON c.course_id = e.course_id
ORDER BY inv.issue_date DESC;

-- -----------------------------------------------------------------------------
-- Query 12: Vehicle maintenance history
-- Business Question: What servicing and repairs have been performed on each vehicle?
-- Expected Output: registration_number, model, service_date, description, cost, maintenance_status
-- ERP Usefulness: Tracks fleet reliability and upcoming service needs.
-- -----------------------------------------------------------------------------
SELECT
    v.registration_number,
    v.model,
    m.service_date,
    m.description,
    m.cost,
    m.maintenance_status
FROM maintenance m
JOIN vehicles v ON v.vehicle_id = m.vehicle_id
ORDER BY m.service_date DESC, v.registration_number;
