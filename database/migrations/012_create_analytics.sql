-- Migration 012: Analytics (Instructor Profile, Attendance & Learner Feedback)
CREATE TABLE IF NOT EXISTS instructor_analytics_profile (
    instructor_id        UUID PRIMARY KEY REFERENCES instructors(instructor_id) ON UPDATE CASCADE ON DELETE CASCADE,
    monthly_salary       NUMERIC(12,2) NOT NULL,
    experience_years     NUMERIC(4,1) NOT NULL,
    employment_status    VARCHAR(20) NOT NULL,
    weekly_working_hours INTEGER NOT NULL,
    joining_date         DATE NOT NULL,
    CONSTRAINT chk_iap_salary CHECK (monthly_salary >= 0),
    CONSTRAINT chk_iap_experience CHECK (experience_years >= 0),
    CONSTRAINT chk_iap_emp_status CHECK (employment_status IN ('FULL_TIME', 'PART_TIME', 'CONTRACT')),
    CONSTRAINT chk_iap_hours CHECK (weekly_working_hours > 0 AND weekly_working_hours <= 80)
);

CREATE TABLE IF NOT EXISTS instructor_attendance (
    attendance_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    instructor_id     UUID NOT NULL REFERENCES instructors(instructor_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    attendance_date   DATE NOT NULL,
    attendance_status VARCHAR(20) NOT NULL,
    check_in_time     TIME,
    check_out_time    TIME,
    CONSTRAINT uq_instructor_attendance_date UNIQUE (instructor_id, attendance_date),
    CONSTRAINT chk_attendance_status CHECK (
        attendance_status IN ('PRESENT', 'ABSENT', 'HALF_DAY', 'LEAVE')
    ),
    CONSTRAINT chk_attendance_times CHECK (
        check_out_time IS NULL OR check_in_time IS NULL OR check_out_time > check_in_time
    )
);

CREATE TABLE IF NOT EXISTS learner_feedback (
    feedback_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lesson_record_id UUID NOT NULL REFERENCES lesson_records(lesson_record_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    booking_id       UUID NOT NULL REFERENCES bookings(booking_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    learner_id       UUID NOT NULL REFERENCES learners(learner_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    instructor_id    UUID NOT NULL REFERENCES instructors(instructor_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    rating           SMALLINT NOT NULL,
    feedback_comment TEXT,
    submitted_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_feedback_lesson_learner UNIQUE (lesson_record_id, learner_id),
    CONSTRAINT chk_feedback_rating CHECK (rating BETWEEN 1 AND 5)
);

CREATE INDEX IF NOT EXISTS idx_attendance_instructor_date ON instructor_attendance(instructor_id, attendance_date);
CREATE INDEX IF NOT EXISTS idx_feedback_instructor_id     ON learner_feedback(instructor_id);
CREATE INDEX IF NOT EXISTS idx_feedback_learner_id        ON learner_feedback(learner_id);
