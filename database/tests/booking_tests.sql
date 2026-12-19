-- =============================================================================
-- FirstGear - Driving School Management ERP
-- File: database/tests/booking_tests.sql
-- Purpose: Validate booking time intervals and GiST overlap exclusion constraints
-- =============================================================================

-- 1. Verify existing data has zero end_time <= start_time violations
DO $$
DECLARE
    v_bad INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_bad FROM bookings WHERE end_time <= start_time;
    IF v_bad > 0 THEN
        RAISE EXCEPTION 'FAIL: Found % bookings with end_time <= start_time', v_bad;
    END IF;
    RAISE NOTICE 'PASS: All bookings satisfy end_time > start_time.';
END $$;

-- 2. Negative test: end_time <= start_time must be rejected
DO $$
BEGIN
    INSERT INTO bookings (learner_id, instructor_id, vehicle_id, start_time, end_time, booking_status)
    VALUES (
        (SELECT learner_id FROM learners LIMIT 1),
        (SELECT instructor_id FROM instructors LIMIT 1),
        (SELECT vehicle_id FROM vehicles LIMIT 1),
        TIMESTAMPTZ '2027-05-01 10:00:00+00',
        TIMESTAMPTZ '2027-05-01 09:00:00+00',
        'SCHEDULED'
    );
    RAISE EXCEPTION 'FAIL: end_time <= start_time was not rejected!';
EXCEPTION
    WHEN check_violation THEN
        RAISE NOTICE 'PASS: chk_bookings_interval rejected end_time <= start_time.';
END $$;

-- 3. Negative test: Overlapping active booking for SAME instructor must be rejected
DO $$
DECLARE
    v_inst UUID;
    v_veh1 UUID;
    v_veh2 UUID;
    v_lr1  UUID;
    v_lr2  UUID;
BEGIN
    SELECT instructor_id INTO v_inst FROM instructors LIMIT 1;
    SELECT vehicle_id INTO v_veh1 FROM vehicles OFFSET 0 LIMIT 1;
    SELECT vehicle_id INTO v_veh2 FROM vehicles OFFSET 1 LIMIT 1;
    SELECT learner_id INTO v_lr1 FROM learners OFFSET 0 LIMIT 1;
    SELECT learner_id INTO v_lr2 FROM learners OFFSET 1 LIMIT 1;

    -- Insert a temporary booking in a clean future slot
    INSERT INTO bookings (learner_id, instructor_id, vehicle_id, start_time, end_time, booking_status)
    VALUES (v_lr1, v_inst, v_veh1, TIMESTAMPTZ '2027-06-01 10:00:00+00', TIMESTAMPTZ '2027-06-01 11:00:00+00', 'CONFIRMED');

    BEGIN
        -- Overlapping slot with SAME instructor, different vehicle & learner
        INSERT INTO bookings (learner_id, instructor_id, vehicle_id, start_time, end_time, booking_status)
        VALUES (v_lr2, v_inst, v_veh2, TIMESTAMPTZ '2027-06-01 10:30:00+00', TIMESTAMPTZ '2027-06-01 11:30:00+00', 'SCHEDULED');
        RAISE EXCEPTION 'FAIL: Overlapping instructor booking was not rejected!';
    EXCEPTION
        WHEN exclusion_violation THEN
            RAISE NOTICE 'PASS: excl_bookings_instructor_overlap rejected overlapping instructor booking.';
    END;

    -- Clean up temporary booking
    DELETE FROM bookings WHERE start_time = TIMESTAMPTZ '2027-06-01 10:00:00+00' AND instructor_id = v_inst;
END $$;

-- 4. Negative test: Overlapping active booking for SAME vehicle must be rejected
DO $$
DECLARE
    v_inst1 UUID;
    v_inst2 UUID;
    v_veh   UUID;
    v_lr1   UUID;
    v_lr2   UUID;
BEGIN
    SELECT instructor_id INTO v_inst1 FROM instructors OFFSET 0 LIMIT 1;
    SELECT instructor_id INTO v_inst2 FROM instructors OFFSET 1 LIMIT 1;
    SELECT vehicle_id INTO v_veh FROM vehicles LIMIT 1;
    SELECT learner_id INTO v_lr1 FROM learners OFFSET 0 LIMIT 1;
    SELECT learner_id INTO v_lr2 FROM learners OFFSET 1 LIMIT 1;

    INSERT INTO bookings (learner_id, instructor_id, vehicle_id, start_time, end_time, booking_status)
    VALUES (v_lr1, v_inst1, v_veh, TIMESTAMPTZ '2027-06-02 10:00:00+00', TIMESTAMPTZ '2027-06-02 11:00:00+00', 'CONFIRMED');

    BEGIN
        INSERT INTO bookings (learner_id, instructor_id, vehicle_id, start_time, end_time, booking_status)
        VALUES (v_lr2, v_inst2, v_veh, TIMESTAMPTZ '2027-06-02 10:30:00+00', TIMESTAMPTZ '2027-06-02 11:30:00+00', 'SCHEDULED');
        RAISE EXCEPTION 'FAIL: Overlapping vehicle booking was not rejected!';
    EXCEPTION
        WHEN exclusion_violation THEN
            RAISE NOTICE 'PASS: excl_bookings_vehicle_overlap rejected overlapping vehicle booking.';
    END;

    DELETE FROM bookings WHERE start_time = TIMESTAMPTZ '2027-06-02 10:00:00+00' AND vehicle_id = v_veh;
END $$;
