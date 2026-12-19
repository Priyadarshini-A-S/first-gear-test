-- =============================================================================
-- FirstGear - Driving School Management ERP
-- File: database/queries/window_functions.sql
-- Queries 28 to 31: Window Function Analytics
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Query 28: Rank instructors based on completed lessons
-- Business Question: How do instructors rank by total completed lessons?
-- Expected Output: instructor_name, completed_lessons, dense_rank
-- ERP Usefulness: Leaderboard for instructor performance & incentive tiers.
-- -----------------------------------------------------------------------------
SELECT
    u.full_name AS instructor_name,
    COUNT(lr.lesson_record_id) AS completed_lessons,
    DENSE_RANK() OVER (ORDER BY COUNT(lr.lesson_record_id) DESC) AS lesson_rank
FROM instructors i
JOIN users u ON u.user_id = i.user_id
LEFT JOIN lesson_records lr ON lr.instructor_id = i.instructor_id
GROUP BY i.instructor_id, u.full_name
ORDER BY lesson_rank, instructor_name;

-- -----------------------------------------------------------------------------
-- Query 29: Rank courses based on enrollment count
-- Business Question: What is the popularity ranking of our driving courses?
-- Expected Output: course_name, enrollment_count, course_rank
-- ERP Usefulness: Identifies flagship courses vs underperforming offerings.
-- -----------------------------------------------------------------------------
SELECT
    c.course_name,
    COUNT(e.enrollment_id) AS enrollment_count,
    RANK() OVER (ORDER BY COUNT(e.enrollment_id) DESC) AS course_rank
FROM courses c
LEFT JOIN enrollments e ON e.course_id = c.course_id
GROUP BY c.course_id, c.course_name
ORDER BY course_rank, c.course_name;

-- -----------------------------------------------------------------------------
-- Query 30: Calculate monthly revenue growth
-- Business Question: What is the month-over-month revenue growth rate (%)?
-- Expected Output: revenue_month, monthly_revenue, prev_month_revenue, growth_pct
-- ERP Usefulness: Tracks business momentum for management & investors.
-- -----------------------------------------------------------------------------
WITH monthly_rev AS (
    SELECT
        DATE_TRUNC('month', payment_date)::DATE AS revenue_month,
        SUM(amount) AS monthly_revenue
    FROM payments
    WHERE payment_status = 'SUCCESS'
    GROUP BY DATE_TRUNC('month', payment_date)
)
SELECT
    revenue_month,
    monthly_revenue,
    LAG(monthly_revenue) OVER (ORDER BY revenue_month) AS prev_month_revenue,
    ROUND(
        100.0 * (monthly_revenue - LAG(monthly_revenue) OVER (ORDER BY revenue_month))
        / NULLIF(LAG(monthly_revenue) OVER (ORDER BY revenue_month), 0),
        2
    ) AS mom_growth_pct
FROM monthly_rev
ORDER BY revenue_month;

-- -----------------------------------------------------------------------------
-- Query 31: Calculate cumulative revenue
-- Business Question: What is the running total of collected revenue over time?
-- Expected Output: revenue_month, monthly_revenue, cumulative_revenue
-- ERP Usefulness: Shows year-to-date cash inflow against annual targets.
-- -----------------------------------------------------------------------------
WITH monthly_rev AS (
    SELECT
        DATE_TRUNC('month', payment_date)::DATE AS revenue_month,
        SUM(amount) AS monthly_revenue
    FROM payments
    WHERE payment_status = 'SUCCESS'
    GROUP BY DATE_TRUNC('month', payment_date)
)
SELECT
    revenue_month,
    monthly_revenue,
    SUM(monthly_revenue) OVER (ORDER BY revenue_month ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS cumulative_revenue
FROM monthly_rev
ORDER BY revenue_month;
