-- =============================================================================
-- FirstGear - Driving School Management ERP
-- File: database/queries/aggregations.sql
-- Queries 13 to 20: Aggregate & KPI Queries
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Query 13: Total revenue collected
-- Business Question: How much actual revenue has been collected (excluding PENDING/FAILED/REFUNDED)?
-- Expected Output: total_collected_revenue, successful_transactions
-- ERP Usefulness: Primary financial KPI on the Executive Dashboard.
-- -----------------------------------------------------------------------------
SELECT
    COALESCE(SUM(amount), 0) AS total_collected_revenue,
    COUNT(*) AS successful_transactions
FROM payments
WHERE payment_status = 'SUCCESS';

-- -----------------------------------------------------------------------------
-- Query 14: Revenue grouped by month
-- Business Question: How much revenue was collected each month?
-- Expected Output: revenue_month, transaction_count, monthly_revenue
-- ERP Usefulness: Powers monthly revenue trend bar/line charts.
-- -----------------------------------------------------------------------------
SELECT
    DATE_TRUNC('month', payment_date)::DATE AS revenue_month,
    COUNT(*) AS transaction_count,
    SUM(amount) AS monthly_revenue
FROM payments
WHERE payment_status = 'SUCCESS'
GROUP BY DATE_TRUNC('month', payment_date)
ORDER BY revenue_month ASC;

-- -----------------------------------------------------------------------------
-- Query 15: Number of enrollments per course
-- Business Question: Which courses are most popular by enrollment count?
-- Expected Output: course_name, enrollment_count, total_agreed_value
-- ERP Usefulness: Guides course pricing and fleet allocation decisions.
-- -----------------------------------------------------------------------------
SELECT
    c.course_name,
    COUNT(e.enrollment_id) AS enrollment_count,
    COALESCE(SUM(e.agreed_price), 0) AS total_agreed_value
FROM courses c
LEFT JOIN enrollments e ON e.course_id = c.course_id
GROUP BY c.course_id, c.course_name
ORDER BY enrollment_count DESC;

-- -----------------------------------------------------------------------------
-- Query 16: Instructor-wise completed lessons
-- Business Question: How many lessons has each instructor completed?
-- Expected Output: instructor_name, completed_lessons_count, avg_lesson_rating
-- ERP Usefulness: Measures instructor workload and teaching output.
-- -----------------------------------------------------------------------------
SELECT
    u.full_name AS instructor_name,
    COUNT(lr.lesson_record_id) AS completed_lessons_count,
    ROUND(AVG(lr.rating), 2) AS avg_lesson_rating
FROM instructors i
JOIN users u ON u.user_id = i.user_id
LEFT JOIN lesson_records lr ON lr.instructor_id = i.instructor_id
GROUP BY i.instructor_id, u.full_name
ORDER BY completed_lessons_count DESC;

-- -----------------------------------------------------------------------------
-- Query 17: Average learner feedback rating
-- Business Question: What is the overall average learner satisfaction rating?
-- Expected Output: total_feedback_count, average_rating
-- ERP Usefulness: Tracks overall service quality across the school.
-- -----------------------------------------------------------------------------
SELECT
    COUNT(*) AS total_feedback_count,
    ROUND(AVG(rating), 2) AS average_rating
FROM learner_feedback;

-- -----------------------------------------------------------------------------
-- Query 18: Vehicle-wise maintenance expenses
-- Business Question: How much has been spent on maintenance for each vehicle?
-- Expected Output: registration_number, model, service_count, total_maintenance_cost
-- ERP Usefulness: Identifies high-cost vehicles for replacement planning.
-- -----------------------------------------------------------------------------
SELECT
    v.registration_number,
    v.model,
    COUNT(m.maintenance_id) AS service_count,
    COALESCE(SUM(m.cost), 0) AS total_maintenance_cost
FROM vehicles v
LEFT JOIN maintenance m ON m.vehicle_id = v.vehicle_id
GROUP BY v.vehicle_id, v.registration_number, v.model
ORDER BY total_maintenance_cost DESC;

-- -----------------------------------------------------------------------------
-- Query 19: Instructor attendance percentage
-- Business Question: What is each instructor's attendance percentage?
-- Expected Output: instructor_name, total_days, present_or_half_days, attendance_pct
-- ERP Usefulness: Supports HR attendance reviews and bonus eligibility.
-- -----------------------------------------------------------------------------
SELECT
    u.full_name AS instructor_name,
    COUNT(ia.attendance_id) AS total_logged_days,
    COUNT(*) FILTER (WHERE ia.attendance_status IN ('PRESENT', 'HALF_DAY')) AS attended_days,
    ROUND(
        100.0 * COUNT(*) FILTER (WHERE ia.attendance_status IN ('PRESENT', 'HALF_DAY'))
        / NULLIF(COUNT(ia.attendance_id), 0),
        2
    ) AS attendance_percentage
FROM instructors i
JOIN users u ON u.user_id = i.user_id
LEFT JOIN instructor_attendance ia ON ia.instructor_id = i.instructor_id
GROUP BY i.instructor_id, u.full_name
ORDER BY attendance_percentage DESC;

-- -----------------------------------------------------------------------------
-- Query 20: Total pending payments
-- Business Question: How much money is currently pending across all learners?
-- Expected Output: pending_payment_count, total_pending_amount
-- ERP Usefulness: Tracks accounts receivable for cash-flow forecasting.
-- -----------------------------------------------------------------------------
SELECT
    COUNT(*) AS pending_payment_count,
    COALESCE(SUM(amount), 0) AS total_pending_amount
FROM payments
WHERE payment_status = 'PENDING';
