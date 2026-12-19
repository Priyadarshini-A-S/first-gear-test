-- =============================================================================
-- FirstGear - Driving School Management ERP
-- File: database/tests/constraint_tests.sql
-- Purpose: Negative & Positive Constraint Validation Tests
-- =============================================================================

-- 1. Negative test: completed_lessons > total_lessons must be rejected
DO $$
BEGIN
    INSERT INTO enrollments (learner_id, course_id, total_lessons, completed_lessons, agreed_price)
    VALUES (
        (SELECT learner_id FROM learners LIMIT 1),
        (SELECT course_id FROM courses LIMIT 1),
        10, 11, 5000.00
    );
    RAISE EXCEPTION 'FAIL: completed_lessons > total_lessons was not rejected!';
EXCEPTION
    WHEN check_violation THEN
        RAISE NOTICE 'PASS: chk_enrollments_completed rejected completed_lessons > total_lessons.';
END $$;

-- 2. Negative test: learner_feedback rating outside 1..5 must be rejected
DO $$
BEGIN
    INSERT INTO learner_feedback (lesson_record_id, booking_id, learner_id, instructor_id, rating)
    SELECT lr.lesson_record_id, lr.booking_id, b.learner_id, lr.instructor_id, 6
    FROM lesson_records lr
    JOIN bookings b ON b.booking_id = lr.booking_id
    LIMIT 1;
    RAISE EXCEPTION 'FAIL: rating = 6 was not rejected!';
EXCEPTION
    WHEN check_violation THEN
        RAISE NOTICE 'PASS: chk_feedback_rating rejected rating = 6.';
END $$;

-- 3. Negative test: duplicate learner profile for same user must be rejected
DO $$
BEGIN
    INSERT INTO learners (user_id, date_of_birth, address)
    VALUES ((SELECT user_id FROM learners LIMIT 1), DATE '2000-01-01', 'Duplicate Test');
    RAISE EXCEPTION 'FAIL: Duplicate learner user_id was not rejected!';
EXCEPTION
    WHEN unique_violation THEN
        RAISE NOTICE 'PASS: UNIQUE(user_id) on learners prevented duplicate profile.';
END $$;

-- 4. Negative test: test_results attempt_number <= 0 must be rejected
DO $$
BEGIN
    INSERT INTO test_results (learner_id, test_date, test_type, attempt_number, result, rto_location)
    VALUES ((SELECT learner_id FROM learners LIMIT 1), CURRENT_DATE, 'DRIVING_TEST', 0, 'FAIL', 'RTO Test');
    RAISE EXCEPTION 'FAIL: attempt_number = 0 was not rejected!';
EXCEPTION
    WHEN check_violation THEN
        RAISE NOTICE 'PASS: chk_test_results_attempt rejected attempt_number = 0.';
END $$;
