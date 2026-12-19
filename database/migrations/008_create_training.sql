-- Migration 008: Lesson Records & Actual Booking Times
CREATE TABLE IF NOT EXISTS lesson_records (
    lesson_record_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id           UUID NOT NULL UNIQUE REFERENCES bookings(booking_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    instructor_id        UUID NOT NULL REFERENCES instructors(instructor_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    topics_covered       TEXT NOT NULL,
    skill_scores         JSONB NOT NULL DEFAULT '{}'::jsonb,
    remarks              TEXT,
    rating               SMALLINT NOT NULL,
    completion_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_lesson_records_rating CHECK (rating BETWEEN 1 AND 5)
);

CREATE TABLE IF NOT EXISTS booking_actual_times (
    booking_id              UUID PRIMARY KEY REFERENCES bookings(booking_id) ON UPDATE CASCADE ON DELETE CASCADE,
    actual_start_time       TIMESTAMPTZ,
    actual_end_time         TIMESTAMPTZ,
    actual_duration_minutes INTEGER,
    instructor_attended     BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT chk_bat_duration CHECK (actual_duration_minutes IS NULL OR actual_duration_minutes >= 0),
    CONSTRAINT chk_bat_interval CHECK (
        actual_end_time IS NULL OR actual_start_time IS NULL OR actual_end_time > actual_start_time
    )
);

CREATE INDEX IF NOT EXISTS idx_lesson_records_instructor ON lesson_records(instructor_id);
