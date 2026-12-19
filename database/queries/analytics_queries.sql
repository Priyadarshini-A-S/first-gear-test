-- =============================================================================
-- FirstGear - Driving School Management ERP
-- File: database/queries/analytics_queries.sql
-- Queries 32 to 38: Advanced Business Intelligence Queries
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Query 32: Identify instructors with the highest average feedback
-- Business Question: Which instructors consistently earn the highest learner ratings?
-- Expected Output: instructor_name, feedback_count, avg_rating
-- ERP Usefulness: Highlights top-rated mentors for VIP/nervous learners.
-- -----------------------------------------------------------------------------
SELECT
    u.full_name AS instructor_name,
    COUNT(lf.feedback_id) AS feedback_count,
    ROUND(AVG(lf.rating), 2) AS avg_rating
FROM instructors i
JOIN users u ON u.user_id = i.user_id
JOIN learner_feedback lf ON lf.instructor_id = i.instructor_id
GROUP BY i.instructor_id, u.full_name
ORDER BY avg_rating DESC, feedback_count DESC;

-- -----------------------------------------------------------------------------
-- Query 33: Identify vehicles with high maintenance costs
-- Business Question: Which vehicles exceed Rs. 15,000 in cumulative maintenance cost?
-- Expected Output: registration_number, model, total_services, total_cost
-- ERP Usefulness: Triggers fleet replacement or warranty audit alerts.
-- -----------------------------------------------------------------------------
SELECT
    v.registration_number,
    v.model,
    COUNT(m.maintenance_id) AS total_services,
    SUM(m.cost) AS total_maintenance_cost
FROM vehicles v
JOIN maintenance m ON m.vehicle_id = v.vehicle_id
GROUP BY v.vehicle_id, v.registration_number, v.model
HAVING SUM(m.cost) > 15000
ORDER BY total_maintenance_cost DESC;

-- -----------------------------------------------------------------------------
-- Query 34: Find learners with overdue invoices
-- Business Question: Which learners have overdue invoices requiring immediate follow-up?
-- Expected Output: invoice_number, learner_name, phone_number, due_date, total_amount
-- ERP Usefulness: Automates overdue payment reminder workflows.
-- -----------------------------------------------------------------------------
SELECT
    inv.invoice_number,
    u.full_name AS learner_name,
    u.phone_number,
    inv.due_date,
    inv.total_amount,
    inv.invoice_status
FROM invoices inv
JOIN enrollments e ON e.enrollment_id = inv.enrollment_id
JOIN learners l ON l.learner_id = e.learner_id
JOIN users u ON u.user_id = l.user_id
WHERE inv.invoice_status = 'OVERDUE'
   OR (inv.invoice_status IN ('ISSUED', 'PARTIALLY_PAID') AND inv.due_date < CURRENT_DATE)
ORDER BY inv.due_date ASC;

-- -----------------------------------------------------------------------------
-- Query 35: Find learners who have completed all lessons
-- Business Question: Which learners have finished 100% of their enrolled lessons?
-- Expected Output: learner_name, course_name, completed_lessons, total_lessons, enrollment_status
-- ERP Usefulness: Identifies learners ready for their final RTO driving test.
-- -----------------------------------------------------------------------------
SELECT
    u.full_name AS learner_name,
    c.course_name,
    e.completed_lessons,
    e.total_lessons,
    e.enrollment_status
FROM enrollments e
JOIN learners l ON l.learner_id = e.learner_id
JOIN users u ON u.user_id = l.user_id
JOIN courses c ON c.course_id = e.course_id
WHERE e.completed_lessons = e.total_lessons
ORDER BY u.full_name;

-- -----------------------------------------------------------------------------
-- Query 36: Identify booking utilization by instructor
-- Business Question: What percentage of each instructor's bookings were completed vs cancelled/no-show?
-- Expected Output: instructor_name, total_bookings, completed, active, cancelled_or_noshow, completion_rate_pct
-- ERP Usefulness: Optimizes instructor shift scheduling and capacity planning.
-- -----------------------------------------------------------------------------
SELECT
    u.full_name AS instructor_name,
    COUNT(b.booking_id) AS total_bookings,
    COUNT(*) FILTER (WHERE b.booking_status = 'COMPLETED') AS completed_bookings,
    COUNT(*) FILTER (WHERE b.booking_status IN ('SCHEDULED', 'CONFIRMED')) AS active_bookings,
    COUNT(*) FILTER (WHERE b.booking_status IN ('CANCELLED', 'NO_SHOW', 'RESCHEDULED')) AS non_completed_bookings,
    ROUND(
        100.0 * COUNT(*) FILTER (WHERE b.booking_status = 'COMPLETED') / NULLIF(COUNT(b.booking_id), 0),
        2
    ) AS completion_rate_pct
FROM instructors i
JOIN users u ON u.user_id = i.user_id
LEFT JOIN bookings b ON b.instructor_id = i.instructor_id
GROUP BY i.instructor_id, u.full_name
ORDER BY total_bookings DESC;

-- -----------------------------------------------------------------------------
-- Query 37: Compare scheduled and actual lesson duration
-- Business Question: Are lessons running on time compared to their scheduled 60-minute slots?
-- Expected Output: booking_id, scheduled_minutes, actual_duration_minutes, variance_minutes
-- ERP Usefulness: Detects chronic delays or shortened lessons via telemetry.
-- -----------------------------------------------------------------------------
SELECT
    b.booking_id,
    ROUND(EXTRACT(EPOCH FROM (b.end_time - b.start_time)) / 60.0, 0) AS scheduled_minutes,
    bat.actual_duration_minutes,
    bat.actual_duration_minutes - ROUND(EXTRACT(EPOCH FROM (b.end_time - b.start_time)) / 60.0, 0) AS variance_minutes,
    bat.instructor_attended
FROM bookings b
JOIN booking_actual_times bat ON bat.booking_id = b.booking_id
WHERE b.booking_status = 'COMPLETED'
ORDER BY ABS(bat.actual_duration_minutes - ROUND(EXTRACT(EPOCH FROM (b.end_time - b.start_time)) / 60.0, 0)) DESC
LIMIT 30;

-- -----------------------------------------------------------------------------
-- Query 38: Generate instructor payroll summaries
-- Business Question: What are the gross, deduction, and net payroll payouts per instructor?
-- Expected Output: instructor_name, pay_period_start, pay_period_end, regular_hours, overtime_hours, gross_amount, net_amount, payment_status
-- ERP Usefulness: Feeds the Accountant's monthly salary disbursement sheet.
-- -----------------------------------------------------------------------------
SELECT
    u.full_name AS instructor_name,
    p.pay_period_start,
    p.pay_period_end,
    p.regular_hours,
    p.overtime_hours,
    p.bonus_amount,
    p.deduction_amount,
    p.gross_amount,
    p.net_amount,
    p.payment_status,
    p.paid_date
FROM payroll p
JOIN instructors i ON i.instructor_id = p.instructor_id
JOIN users u ON u.user_id = i.user_id
ORDER BY p.pay_period_start DESC, p.net_amount DESC;
