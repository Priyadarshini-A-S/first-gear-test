-- =============================================================================
-- FirstGear - Driving School Management ERP
-- File: database/tests/analytics_tests.sql
-- Purpose: Validate analytics profiles, attendance, and booking actual times
-- =============================================================================

-- 1. Verify 1:1 parity between instructors and instructor_analytics_profile
DO $$
DECLARE
    v_inst INTEGER;
    v_iap  INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_inst FROM instructors;
    SELECT COUNT(*) INTO v_iap  FROM instructor_analytics_profile;
    IF v_inst <> v_iap THEN
        RAISE EXCEPTION 'FAIL: instructors (%) != instructor_analytics_profile (%)', v_inst, v_iap;
    END IF;
    RAISE NOTICE 'PASS: 1:1 instructor_analytics_profile parity verified (% rows).', v_iap;
END $$;

-- 2. Verify 1:1 parity between bookings and booking_actual_times
DO $$
DECLARE
    v_bk  INTEGER;
    v_bat INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_bk  FROM bookings;
    SELECT COUNT(*) INTO v_bat FROM booking_actual_times;
    IF v_bk <> v_bat THEN
        RAISE EXCEPTION 'FAIL: bookings (%) != booking_actual_times (%)', v_bk, v_bat;
    END IF;
    RAISE NOTICE 'PASS: 1:1 booking_actual_times parity verified (% rows).', v_bat;
END $$;

-- 3. Negative test: check_out_time <= check_in_time must be rejected
DO $$
BEGIN
    INSERT INTO instructor_attendance (instructor_id, attendance_date, attendance_status, check_in_time, check_out_time)
    VALUES ((SELECT instructor_id FROM instructors LIMIT 1), DATE '2027-01-01', 'PRESENT', TIME '10:00:00', TIME '09:00:00');
    RAISE EXCEPTION 'FAIL: Invalid check_out_time <= check_in_time was not rejected!';
EXCEPTION
    WHEN check_violation THEN
        RAISE NOTICE 'PASS: chk_attendance_times rejected check_out_time <= check_in_time.';
END $$;
