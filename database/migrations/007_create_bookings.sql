-- Migration 007: Bookings & Conflict Exclusion Constraints
CREATE TABLE IF NOT EXISTS bookings (
    booking_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    learner_id     UUID NOT NULL REFERENCES learners(learner_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    instructor_id  UUID NOT NULL REFERENCES instructors(instructor_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    vehicle_id     UUID NOT NULL REFERENCES vehicles(vehicle_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    start_time     TIMESTAMPTZ NOT NULL,
    end_time       TIMESTAMPTZ NOT NULL,
    booking_status VARCHAR(20) NOT NULL DEFAULT 'SCHEDULED',
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_bookings_interval CHECK (end_time > start_time),
    CONSTRAINT chk_bookings_status CHECK (
        booking_status IN ('SCHEDULED', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'RESCHEDULED', 'NO_SHOW')
    )
);

ALTER TABLE bookings DROP CONSTRAINT IF EXISTS excl_bookings_instructor_overlap;
ALTER TABLE bookings
    ADD CONSTRAINT excl_bookings_instructor_overlap
    EXCLUDE USING gist (
        instructor_id WITH =,
        tstzrange(start_time, end_time, '[)') WITH &&
    )
    WHERE (booking_status IN ('SCHEDULED', 'CONFIRMED'));

ALTER TABLE bookings DROP CONSTRAINT IF EXISTS excl_bookings_vehicle_overlap;
ALTER TABLE bookings
    ADD CONSTRAINT excl_bookings_vehicle_overlap
    EXCLUDE USING gist (
        vehicle_id WITH =,
        tstzrange(start_time, end_time, '[)') WITH &&
    )
    WHERE (booking_status IN ('SCHEDULED', 'CONFIRMED'));

CREATE INDEX IF NOT EXISTS idx_bookings_learner_id    ON bookings(learner_id);
CREATE INDEX IF NOT EXISTS idx_bookings_instructor_id ON bookings(instructor_id);
CREATE INDEX IF NOT EXISTS idx_bookings_vehicle_id    ON bookings(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_bookings_status_start  ON bookings(booking_status, start_time);
