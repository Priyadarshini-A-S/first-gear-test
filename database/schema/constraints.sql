-- =============================================================================
-- FirstGear - Driving School Management ERP
-- File: database/schema/constraints.sql
-- Purpose: Advanced multi-row & cross-table integrity mechanisms:
--          1. GiST exclusion constraints preventing overlapping active bookings
--             for the same instructor or same vehicle.
--          2. Trigger enforcing updated_at timestamps on users.
--          3. Trigger enforcing relational consistency on learner_feedback
--             (booking_id & instructor_id must match lesson_records, and
--              learner_id must match bookings).
-- =============================================================================

-- 1. Prevent overlapping active bookings for the same instructor
ALTER TABLE bookings
    DROP CONSTRAINT IF EXISTS excl_bookings_instructor_overlap;

ALTER TABLE bookings
    ADD CONSTRAINT excl_bookings_instructor_overlap
    EXCLUDE USING gist (
        instructor_id WITH =,
        tstzrange(start_time, end_time, '[)') WITH &&
    )
    WHERE (booking_status IN ('SCHEDULED', 'CONFIRMED'));

-- 2. Prevent overlapping active bookings for the same vehicle
ALTER TABLE bookings
    DROP CONSTRAINT IF EXISTS excl_bookings_vehicle_overlap;

ALTER TABLE bookings
    ADD CONSTRAINT excl_bookings_vehicle_overlap
    EXCLUDE USING gist (
        vehicle_id WITH =,
        tstzrange(start_time, end_time, '[)') WITH &&
    )
    WHERE (booking_status IN ('SCHEDULED', 'CONFIRMED'));

-- 3. Auto-update users.updated_at on row modification
CREATE OR REPLACE FUNCTION fn_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW
    EXECUTE FUNCTION fn_set_updated_at();

-- 4. Enforce cross-table relational consistency on learner_feedback
CREATE OR REPLACE FUNCTION fn_validate_learner_feedback()
RETURNS TRIGGER AS $$
DECLARE
    v_lr_booking_id    UUID;
    v_lr_instructor_id UUID;
    v_bk_learner_id    UUID;
BEGIN
    SELECT booking_id, instructor_id
      INTO v_lr_booking_id, v_lr_instructor_id
      FROM lesson_records
     WHERE lesson_record_id = NEW.lesson_record_id;

    IF v_lr_booking_id IS NULL THEN
        RAISE EXCEPTION 'Referenced lesson_record_id % does not exist', NEW.lesson_record_id;
    END IF;

    IF NEW.booking_id <> v_lr_booking_id THEN
        RAISE EXCEPTION 'Feedback booking_id (%) does not match lesson_record booking_id (%)',
            NEW.booking_id, v_lr_booking_id;
    END IF;

    IF NEW.instructor_id <> v_lr_instructor_id THEN
        RAISE EXCEPTION 'Feedback instructor_id (%) does not match lesson_record instructor_id (%)',
            NEW.instructor_id, v_lr_instructor_id;
    END IF;

    SELECT learner_id INTO v_bk_learner_id
      FROM bookings
     WHERE booking_id = NEW.booking_id;

    IF NEW.learner_id <> v_bk_learner_id THEN
        RAISE EXCEPTION 'Feedback learner_id (%) does not match booking learner_id (%)',
            NEW.learner_id, v_bk_learner_id;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_validate_learner_feedback ON learner_feedback;
CREATE TRIGGER trg_validate_learner_feedback
    BEFORE INSERT OR UPDATE ON learner_feedback
    FOR EACH ROW
    EXECUTE FUNCTION fn_validate_learner_feedback();
