-- Migration 003: Courses & Enquiries
CREATE TABLE IF NOT EXISTS courses (
    course_id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_name             VARCHAR(120) NOT NULL UNIQUE,
    course_price            NUMERIC(12,2) NOT NULL,
    vehicle_type            VARCHAR(30) NOT NULL,
    total_lessons           INTEGER NOT NULL,
    lesson_duration_minutes INTEGER NOT NULL,
    description             TEXT,
    is_active               BOOLEAN NOT NULL DEFAULT TRUE,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_courses_price CHECK (course_price >= 0),
    CONSTRAINT chk_courses_lessons CHECK (total_lessons > 0),
    CONSTRAINT chk_courses_duration CHECK (lesson_duration_minutes > 0),
    CONSTRAINT chk_courses_vehicle_type CHECK (
        vehicle_type IN ('CAR_MANUAL', 'CAR_AUTOMATIC', 'MOTORCYCLE', 'HEAVY_VEHICLE')
    )
);

CREATE TABLE IF NOT EXISTS enquiries (
    enquiry_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name           VARCHAR(120) NOT NULL,
    phone          VARCHAR(20) NOT NULL,
    course_id      UUID NOT NULL REFERENCES courses(course_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    enquiry_source VARCHAR(40) NOT NULL,
    enquiry_status VARCHAR(20) NOT NULL DEFAULT 'NEW',
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_enquiries_source CHECK (
        enquiry_source IN ('WALK_IN', 'WEBSITE', 'PHONE', 'REFERRAL', 'SOCIAL_MEDIA')
    ),
    CONSTRAINT chk_enquiries_status CHECK (
        enquiry_status IN ('NEW', 'CONTACTED', 'CONVERTED', 'LOST')
    )
);

CREATE INDEX IF NOT EXISTS idx_enquiries_course_status ON enquiries(course_id, enquiry_status);
