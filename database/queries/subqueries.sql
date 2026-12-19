-- =============================================================================
-- FirstGear - Driving School Management ERP
-- File: database/queries/subqueries.sql
-- Queries 21 to 23: Subquery Demonstrations
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Query 21: Learners who have paid more than the average payment
-- Business Question: Which learners have total successful payments above the average learner payment?
-- Expected Output: learner_id, learner_name, total_paid
-- ERP Usefulness: Identifies high-value customers (e.g., heavy vehicle / multi-course).
-- -----------------------------------------------------------------------------
SELECT
    l.learner_id,
    u.full_name AS learner_name,
    SUM(p.amount) AS total_paid
FROM learners l
JOIN users u ON u.user_id = l.user_id
JOIN payments p ON p.learner_id = l.learner_id
WHERE p.payment_status = 'SUCCESS'
GROUP BY l.learner_id, u.full_name
HAVING SUM(p.amount) > (
    SELECT AVG(amount)
    FROM payments
    WHERE payment_status = 'SUCCESS'
)
ORDER BY total_paid DESC;

-- -----------------------------------------------------------------------------
-- Query 22: Instructors who completed more lessons than the average
-- Business Question: Which instructors have completed more lessons than the school-wide instructor average?
-- Expected Output: instructor_id, instructor_name, completed_lessons
-- ERP Usefulness: Recognizes top-performing instructors for incentives.
-- -----------------------------------------------------------------------------
SELECT
    i.instructor_id,
    u.full_name AS instructor_name,
    COUNT(lr.lesson_record_id) AS completed_lessons
FROM instructors i
JOIN users u ON u.user_id = i.user_id
JOIN lesson_records lr ON lr.instructor_id = i.instructor_id
GROUP BY i.instructor_id, u.full_name
HAVING COUNT(lr.lesson_record_id) > (
    SELECT AVG(cnt)
    FROM (
        SELECT COUNT(*) AS cnt
        FROM lesson_records
        GROUP BY instructor_id
    ) sub
)
ORDER BY completed_lessons DESC;

-- -----------------------------------------------------------------------------
-- Query 23: Vehicles with maintenance expenses greater than the average
-- Business Question: Which vehicles cost more to maintain than the average fleet vehicle?
-- Expected Output: vehicle_id, registration_number, model, total_maintenance_cost
-- ERP Usefulness: Flags outlier vehicles for inspection or retirement.
-- -----------------------------------------------------------------------------
SELECT
    v.vehicle_id,
    v.registration_number,
    v.model,
    SUM(m.cost) AS total_maintenance_cost
FROM vehicles v
JOIN maintenance m ON m.vehicle_id = v.vehicle_id
GROUP BY v.vehicle_id, v.registration_number, v.model
HAVING SUM(m.cost) > (
    SELECT AVG(v_cost)
    FROM (
        SELECT SUM(cost) AS v_cost
        FROM maintenance
        GROUP BY vehicle_id
    ) sub
)
ORDER BY total_maintenance_cost DESC;
