-- =============================================================================
-- FirstGear - Driving School Management ERP
-- File: database/tests/relationship_tests.sql
-- Purpose: Structure, Row Count, and Foreign Key Integrity Validation
-- =============================================================================

-- 1. Verify exactly 23 base tables exist in public schema
DO $$
DECLARE
    v_table_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_table_count
    FROM information_schema.tables
    WHERE table_schema = 'public' AND table_type = 'BASE TABLE';

    IF v_table_count <> 23 THEN
        RAISE EXCEPTION 'FAIL: Expected 23 tables, found %', v_table_count;
    END IF;
    RAISE NOTICE 'PASS: Exactly 23 tables exist in public schema.';
END $$;

-- 2. Verify exact seeded row counts per table (2,793 total)
SELECT
    tbl,
    actual_rows,
    expected_rows,
    CASE WHEN actual_rows = expected_rows THEN 'PASS' ELSE 'FAIL' END AS status
FROM (
    SELECT 'roles' AS tbl, (SELECT COUNT(*) FROM roles) AS actual_rows, 7 AS expected_rows
    UNION ALL SELECT 'users', (SELECT COUNT(*) FROM users), 135
    UNION ALL SELECT 'courses', (SELECT COUNT(*) FROM courses), 4
    UNION ALL SELECT 'learners', (SELECT COUNT(*) FROM learners), 120
    UNION ALL SELECT 'instructors', (SELECT COUNT(*) FROM instructors), 10
    UNION ALL SELECT 'vehicles', (SELECT COUNT(*) FROM vehicles), 18
    UNION ALL SELECT 'enquiries', (SELECT COUNT(*) FROM enquiries), 160
    UNION ALL SELECT 'enrollments', (SELECT COUNT(*) FROM enrollments), 120
    UNION ALL SELECT 'bookings', (SELECT COUNT(*) FROM bookings), 500
    UNION ALL SELECT 'lesson_records', (SELECT COUNT(*) FROM lesson_records), 276
    UNION ALL SELECT 'payments', (SELECT COUNT(*) FROM payments), 186
    UNION ALL SELECT 'licences', (SELECT COUNT(*) FROM licences), 90
    UNION ALL SELECT 'maintenance', (SELECT COUNT(*) FROM maintenance), 55
    UNION ALL SELECT 'instructor_analytics_profile', (SELECT COUNT(*) FROM instructor_analytics_profile), 10
    UNION ALL SELECT 'instructor_attendance', (SELECT COUNT(*) FROM instructor_attendance), 300
    UNION ALL SELECT 'booking_actual_times', (SELECT COUNT(*) FROM booking_actual_times), 500
    UNION ALL SELECT 'learner_feedback', (SELECT COUNT(*) FROM learner_feedback), 276
    UNION ALL SELECT 'documents', (SELECT COUNT(*) FROM documents), 5
    UNION ALL SELECT 'invoices', (SELECT COUNT(*) FROM invoices), 4
    UNION ALL SELECT 'traffic_fines', (SELECT COUNT(*) FROM traffic_fines), 4
    UNION ALL SELECT 'payroll', (SELECT COUNT(*) FROM payroll), 4
    UNION ALL SELECT 'vehicle_expenses', (SELECT COUNT(*) FROM vehicle_expenses), 5
    UNION ALL SELECT 'test_results', (SELECT COUNT(*) FROM test_results), 4
) counts
ORDER BY tbl;

-- 3. Verify zero orphan foreign keys on core relationships
DO $$
DECLARE
    v_orphans INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_orphans
    FROM enrollments e
    LEFT JOIN learners l ON l.learner_id = e.learner_id
    LEFT JOIN courses c ON c.course_id = e.course_id
    WHERE l.learner_id IS NULL OR c.course_id IS NULL;
    IF v_orphans > 0 THEN RAISE EXCEPTION 'FAIL: Orphan enrollments found: %', v_orphans; END IF;

    SELECT COUNT(*) INTO v_orphans
    FROM bookings b
    LEFT JOIN learners l ON l.learner_id = b.learner_id
    LEFT JOIN instructors i ON i.instructor_id = b.instructor_id
    LEFT JOIN vehicles v ON v.vehicle_id = b.vehicle_id
    WHERE l.learner_id IS NULL OR i.instructor_id IS NULL OR v.vehicle_id IS NULL;
    IF v_orphans > 0 THEN RAISE EXCEPTION 'FAIL: Orphan bookings found: %', v_orphans; END IF;

    SELECT COUNT(*) INTO v_orphans
    FROM learner_feedback lf
    JOIN lesson_records lr ON lr.lesson_record_id = lf.lesson_record_id
    WHERE lf.booking_id <> lr.booking_id OR lf.instructor_id <> lr.instructor_id;
    IF v_orphans > 0 THEN RAISE EXCEPTION 'FAIL: Feedback mismatch with lesson_records: %', v_orphans; END IF;

    RAISE NOTICE 'PASS: Zero orphan or mismatched foreign keys detected.';
END $$;
