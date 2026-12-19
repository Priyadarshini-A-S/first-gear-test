-- =============================================================================
-- FirstGear - Driving School Management ERP
-- File: database/queries/basic_queries.sql
-- Queries 1 to 6: Basic SQL Operations
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Query 1: Display all learners
-- Business Question: Who are all the registered learners in the driving school?
-- Expected Output: learner_id, full_name, email, phone_number, date_of_birth, address
-- ERP Usefulness: Powers the Receptionist/Admin Learner Directory screen.
-- -----------------------------------------------------------------------------
SELECT
    l.learner_id,
    u.full_name,
    u.email,
    u.phone_number,
    l.date_of_birth,
    l.address
FROM learners l
JOIN users u ON u.user_id = l.user_id
ORDER BY u.full_name;

-- -----------------------------------------------------------------------------
-- Query 2: Display all instructors
-- Business Question: Which driving instructors are registered and what is their status?
-- Expected Output: instructor_id, full_name, email, qualification, employment_status
-- ERP Usefulness: Used by operations managers for instructor roster & scheduling.
-- -----------------------------------------------------------------------------
SELECT
    i.instructor_id,
    u.full_name,
    u.email,
    u.phone_number,
    i.gender,
    i.qualification,
    i.employment_status
FROM instructors i
JOIN users u ON u.user_id = i.user_id
ORDER BY u.full_name;

-- -----------------------------------------------------------------------------
-- Query 3: Display all available vehicles
-- Business Question: Which training vehicles are currently available for lessons?
-- Expected Output: vehicle_id, registration_number, vehicle_type, model, insurance_expiry
-- ERP Usefulness: Filters fleet dropdowns when creating new bookings.
-- -----------------------------------------------------------------------------
SELECT
    vehicle_id,
    registration_number,
    vehicle_type,
    model,
    insurance_expiry
FROM vehicles
WHERE vehicle_status = 'AVAILABLE'
ORDER BY vehicle_type, registration_number;

-- -----------------------------------------------------------------------------
-- Query 4: Find learners enrolled in a particular course
-- Business Question: Which learners are enrolled in 'Car Manual Standard'?
-- Expected Output: learner_id, full_name, course_name, enrollment_status, completed_lessons, total_lessons
-- ERP Usefulness: Helps coordinators manage course-specific batches & progress.
-- -----------------------------------------------------------------------------
SELECT
    l.learner_id,
    u.full_name AS learner_name,
    c.course_name,
    e.enrollment_status,
    e.completed_lessons,
    e.total_lessons
FROM enrollments e
JOIN learners l ON l.learner_id = e.learner_id
JOIN users u ON u.user_id = l.user_id
JOIN courses c ON c.course_id = e.course_id
WHERE c.course_name = 'Car Manual Standard'
ORDER BY u.full_name;

-- -----------------------------------------------------------------------------
-- Query 5: Find pending payments
-- Business Question: Which learner payments are still pending collection?
-- Expected Output: payment_id, learner_name, amount, payment_method, payment_date, transaction_reference
-- ERP Usefulness: Drives the Accountant's follow-up & fee collection queue.
-- -----------------------------------------------------------------------------
SELECT
    p.payment_id,
    u.full_name AS learner_name,
    u.phone_number,
    p.amount,
    p.payment_method,
    p.payment_date,
    p.transaction_reference
FROM payments p
JOIN learners l ON l.learner_id = p.learner_id
JOIN users u ON u.user_id = l.user_id
WHERE p.payment_status = 'PENDING'
ORDER BY p.payment_date DESC;

-- -----------------------------------------------------------------------------
-- Query 6: Find upcoming bookings
-- Business Question: Which active lessons are scheduled or confirmed for upcoming slots?
-- Expected Output: booking_id, start_time, end_time, booking_status, learner_id, instructor_id, vehicle_id
-- ERP Usefulness: Displays the daily/weekly dispatch schedule for front-desk staff.
-- -----------------------------------------------------------------------------
SELECT
    booking_id,
    start_time,
    end_time,
    booking_status,
    learner_id,
    instructor_id,
    vehicle_id
FROM bookings
WHERE booking_status IN ('SCHEDULED', 'CONFIRMED')
  AND start_time >= TIMESTAMPTZ '2026-12-19 00:00:00+00'
ORDER BY start_time ASC;
