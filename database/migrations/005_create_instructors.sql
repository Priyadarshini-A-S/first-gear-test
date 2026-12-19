-- Migration 005: Instructors
CREATE TABLE IF NOT EXISTS instructors (
    instructor_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id           UUID NOT NULL UNIQUE REFERENCES users(user_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    gender            VARCHAR(20) NOT NULL,
    qualification     VARCHAR(150) NOT NULL,
    employment_status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_instructors_gender CHECK (
        gender IN ('MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY')
    ),
    CONSTRAINT chk_instructors_status CHECK (
        employment_status IN ('ACTIVE', 'ON_LEAVE', 'TERMINATED', 'RESIGNED')
    )
);
