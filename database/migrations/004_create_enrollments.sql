-- Migration 004: Enrollments
CREATE TABLE IF NOT EXISTS enrollments (
    enrollment_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    learner_id        UUID NOT NULL REFERENCES learners(learner_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    course_id         UUID NOT NULL REFERENCES courses(course_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    enrollment_date   DATE NOT NULL DEFAULT CURRENT_DATE,
    total_lessons     INTEGER NOT NULL,
    completed_lessons INTEGER NOT NULL DEFAULT 0,
    agreed_price      NUMERIC(12,2) NOT NULL,
    enrollment_status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_enrollments_total CHECK (total_lessons > 0),
    CONSTRAINT chk_enrollments_completed CHECK (completed_lessons >= 0 AND completed_lessons <= total_lessons),
    CONSTRAINT chk_enrollments_price CHECK (agreed_price >= 0),
    CONSTRAINT chk_enrollments_status CHECK (
        enrollment_status IN ('ACTIVE', 'COMPLETED', 'CANCELLED', 'ON_HOLD')
    )
);

CREATE INDEX IF NOT EXISTS idx_enrollments_learner_id ON enrollments(learner_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_course_id  ON enrollments(course_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_status     ON enrollments(enrollment_status);
