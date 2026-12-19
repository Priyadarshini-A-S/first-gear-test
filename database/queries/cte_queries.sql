-- =============================================================================
-- FirstGear - Driving School Management ERP
-- File: database/queries/cte_queries.sql
-- Queries 24 to 27: Common Table Expression (CTE) Reports
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Query 24: Monthly revenue report
-- Business Question: What is the monthly breakdown of successful vs refunded vs pending payments?
-- Expected Output: month, successful_amount, pending_amount, refunded_amount, total_txns
-- ERP Usefulness: Executive finance summary for monthly P&L reviews.
-- -----------------------------------------------------------------------------
WITH monthly_payments AS (
    SELECT
        DATE_TRUNC('month', payment_date)::DATE AS payment_month,
        payment_status,
        amount
    FROM payments
)
SELECT
    payment_month,
    COALESCE(SUM(amount) FILTER (WHERE payment_status = 'SUCCESS'), 0)  AS collected_revenue,
    COALESCE(SUM(amount) FILTER (WHERE payment_status = 'PENDING'), 0)  AS pending_amount,
    COALESCE(SUM(amount) FILTER (WHERE payment_status = 'REFUNDED'), 0) AS refunded_amount,
    COUNT(*) AS total_transactions
FROM monthly_payments
GROUP BY payment_month
ORDER BY payment_month ASC;

-- -----------------------------------------------------------------------------
-- Query 25: Instructor performance report
-- Business Question: How does each instructor perform across completed lessons, ratings, and attendance?
-- Expected Output: instructor_name, experience_years, lessons_completed, avg_feedback_rating, attended_days
-- ERP Usefulness: Unified HR appraisal & performance dashboard.
-- -----------------------------------------------------------------------------
WITH lesson_stats AS (
    SELECT instructor_id, COUNT(*) AS lessons_completed
    FROM lesson_records
    GROUP BY instructor_id
),
feedback_stats AS (
    SELECT instructor_id, ROUND(AVG(rating), 2) AS avg_feedback_rating
    FROM learner_feedback
    GROUP BY instructor_id
),
attendance_stats AS (
    SELECT
        instructor_id,
        COUNT(*) FILTER (WHERE attendance_status IN ('PRESENT', 'HALF_DAY')) AS attended_days
    FROM instructor_attendance
    GROUP BY instructor_id
)
SELECT
    u.full_name AS instructor_name,
    iap.experience_years,
    COALESCE(ls.lessons_completed, 0) AS lessons_completed,
    COALESCE(fs.avg_feedback_rating, 0) AS avg_feedback_rating,
    COALESCE(att.attended_days, 0) AS attended_days
FROM instructors i
JOIN users u ON u.user_id = i.user_id
LEFT JOIN instructor_analytics_profile iap ON iap.instructor_id = i.instructor_id
LEFT JOIN lesson_stats ls ON ls.instructor_id = i.instructor_id
LEFT JOIN feedback_stats fs ON fs.instructor_id = i.instructor_id
LEFT JOIN attendance_stats att ON att.instructor_id = i.instructor_id
ORDER BY lessons_completed DESC, avg_feedback_rating DESC;

-- -----------------------------------------------------------------------------
-- Query 26: Learner progress report
-- Business Question: What is each learner's course completion percentage and payment balance?
-- Expected Output: learner_name, course_name, completion_pct, agreed_price, paid_amount, balance_due
-- ERP Usefulness: Helps receptionists track both academic progress and fee dues.
-- -----------------------------------------------------------------------------
WITH paid_totals AS (
    SELECT
        enrollment_id,
        SUM(amount) FILTER (WHERE payment_status = 'SUCCESS') AS paid_amount
    FROM payments
    GROUP BY enrollment_id
)
SELECT
    u.full_name AS learner_name,
    c.course_name,
    e.completed_lessons,
    e.total_lessons,
    ROUND(100.0 * e.completed_lessons / e.total_lessons, 1) AS completion_pct,
    e.agreed_price,
    COALESCE(pt.paid_amount, 0) AS paid_amount,
    GREATEST(e.agreed_price - COALESCE(pt.paid_amount, 0), 0) AS balance_due
FROM enrollments e
JOIN learners l ON l.learner_id = e.learner_id
JOIN users u ON u.user_id = l.user_id
JOIN courses c ON c.course_id = e.course_id
LEFT JOIN paid_totals pt ON pt.enrollment_id = e.enrollment_id
ORDER BY completion_pct DESC, balance_due DESC;

-- -----------------------------------------------------------------------------
-- Query 27: Vehicle cost analysis
-- Business Question: What is the total cost of ownership (maintenance + expenses + fines) per vehicle?
-- Expected Output: registration_number, model, maintenance_cost, operational_expenses, traffic_fines, total_vehicle_cost
-- ERP Usefulness: Consolidates all 3 fleet cost tables into one management report.
-- -----------------------------------------------------------------------------
WITH maint_sum AS (
    SELECT vehicle_id, SUM(cost) AS maintenance_cost
    FROM maintenance
    GROUP BY vehicle_id
),
exp_sum AS (
    SELECT vehicle_id, SUM(amount) AS operational_expenses
    FROM vehicle_expenses
    GROUP BY vehicle_id
),
fine_sum AS (
    SELECT vehicle_id, SUM(fine_amount) AS traffic_fines
    FROM traffic_fines
    GROUP BY vehicle_id
)
SELECT
    v.registration_number,
    v.model,
    v.vehicle_status,
    COALESCE(m.maintenance_cost, 0) AS maintenance_cost,
    COALESCE(e.operational_expenses, 0) AS operational_expenses,
    COALESCE(f.traffic_fines, 0) AS traffic_fines,
    COALESCE(m.maintenance_cost, 0) + COALESCE(e.operational_expenses, 0) + COALESCE(f.traffic_fines, 0) AS total_vehicle_cost
FROM vehicles v
LEFT JOIN maint_sum m ON m.vehicle_id = v.vehicle_id
LEFT JOIN exp_sum e ON e.vehicle_id = v.vehicle_id
LEFT JOIN fine_sum f ON f.vehicle_id = v.vehicle_id
ORDER BY total_vehicle_cost DESC;
