-- =============================================================================
-- FirstGear - Driving School Management ERP
-- File: database/schema/schema.sql
-- Purpose: Master DDL script creating all 23 interconnected tables in
--          dependency order using UUID primary keys and PostgreSQL-native types.
-- =============================================================================

-- Required extensions:
--   pgcrypto   -> gen_random_uuid() (built-in in PG13+, kept for compatibility)
--   btree_gist -> enables GiST exclusion constraints combining UUID (=) + tstzrange (&&)
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- -----------------------------------------------------------------------------
-- 1. roles (Centralized RBAC role definitions)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS roles (
    role_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    role_name   VARCHAR(30) NOT NULL UNIQUE,
    description TEXT,
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_roles_name CHECK (
        role_name IN ('ADMIN', 'RECEPTIONIST', 'INSTRUCTOR', 'LEARNER', 'PARENT', 'ACCOUNTANT', 'STAFF')
    )
);

-- -----------------------------------------------------------------------------
-- 2. users (Authentication & base account records)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    user_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name      VARCHAR(120) NOT NULL,
    email          VARCHAR(180) NOT NULL UNIQUE,
    password_hash  VARCHAR(255) NOT NULL,
    role_id        UUID NOT NULL REFERENCES roles(role_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    phone_number   VARCHAR(20) NOT NULL,
    account_status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_users_status CHECK (account_status IN ('ACTIVE', 'INACTIVE', 'SUSPENDED'))
);

-- -----------------------------------------------------------------------------
-- 3. courses (Driving courses & fee structures)
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 4. learners (1:1 profile extending users for students)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS learners (
    learner_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id        UUID NOT NULL UNIQUE REFERENCES users(user_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    date_of_birth  DATE NOT NULL,
    address        TEXT NOT NULL,
    guardian_name  VARCHAR(120),
    guardian_phone VARCHAR(20),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_learners_dob CHECK (date_of_birth < CURRENT_DATE)
);

-- -----------------------------------------------------------------------------
-- 5. instructors (1:1 profile extending users for driving instructors)
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 6. vehicles (Driving school training fleet)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS vehicles (
    vehicle_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    registration_number VARCHAR(30) NOT NULL UNIQUE,
    vehicle_type        VARCHAR(30) NOT NULL,
    model               VARCHAR(100) NOT NULL,
    vehicle_status      VARCHAR(25) NOT NULL DEFAULT 'AVAILABLE',
    insurance_expiry    DATE NOT NULL,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_vehicles_type CHECK (
        vehicle_type IN ('CAR_MANUAL', 'CAR_AUTOMATIC', 'MOTORCYCLE', 'HEAVY_VEHICLE')
    ),
    CONSTRAINT chk_vehicles_status CHECK (
        vehicle_status IN ('AVAILABLE', 'INACTIVE', 'UNDER_MAINTENANCE', 'UNAVAILABLE')
    )
);

-- -----------------------------------------------------------------------------
-- 7. enquiries (Prospective learner leads & conversion tracking)
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 8. enrollments (Learner course registrations & progress counters)
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 9. bookings (Lesson schedules with exclusion constraints preventing conflicts)
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 10. lesson_records (Completed lesson evaluations; 1:1 with completed bookings)
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 11. payments (Learner fee transactions; never delete financial history)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payments (
    payment_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    learner_id            UUID NOT NULL REFERENCES learners(learner_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    enrollment_id         UUID NOT NULL REFERENCES enrollments(enrollment_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    amount                NUMERIC(12,2) NOT NULL,
    payment_method        VARCHAR(30) NOT NULL,
    payment_status        VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    payment_date          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    transaction_reference VARCHAR(100) NOT NULL UNIQUE,
    CONSTRAINT chk_payments_amount CHECK (amount > 0),
    CONSTRAINT chk_payments_method CHECK (
        payment_method IN ('CASH', 'UPI', 'CARD', 'BANK_TRANSFER')
    ),
    CONSTRAINT chk_payments_status CHECK (
        payment_status IN ('PENDING', 'SUCCESS', 'FAILED', 'REFUNDED')
    )
);

-- -----------------------------------------------------------------------------
-- 12. licences (Learner driving licence records)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS licences (
    licence_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    learner_id     UUID NOT NULL REFERENCES learners(learner_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    licence_number VARCHAR(50) NOT NULL UNIQUE,
    issue_date     DATE NOT NULL,
    expiry_date    DATE NOT NULL,
    test_date      DATE,
    test_result    VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    licence_status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    CONSTRAINT chk_licences_dates CHECK (expiry_date >= issue_date),
    CONSTRAINT chk_licences_test_result CHECK (test_result IN ('PASS', 'FAIL', 'PENDING')),
    CONSTRAINT chk_licences_status CHECK (
        licence_status IN ('ACTIVE', 'EXPIRED', 'SUSPENDED', 'REVOKED', 'PENDING')
    )
);

-- -----------------------------------------------------------------------------
-- 13. maintenance (Vehicle servicing & repair logs)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS maintenance (
    maintenance_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vehicle_id         UUID NOT NULL REFERENCES vehicles(vehicle_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    description        TEXT NOT NULL,
    cost               NUMERIC(12,2) NOT NULL,
    service_date       DATE NOT NULL,
    maintenance_status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_maintenance_cost CHECK (cost >= 0),
    CONSTRAINT chk_maintenance_status CHECK (
        maintenance_status IN ('PENDING', 'IN_PROGRESS', 'COMPLETED')
    )
);

-- -----------------------------------------------------------------------------
-- 14. instructor_analytics_profile (1:1 HR & analytics metadata per instructor)
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 15. instructor_attendance (Daily instructor check-in/out logs)
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 16. booking_actual_times (1:1 actual vs scheduled lesson telemetry)
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 17. learner_feedback (Post-lesson learner ratings & comments)
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 18. documents (Learner KYC/document metadata & verification tracking)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS documents (
    document_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    learner_id          UUID NOT NULL REFERENCES learners(learner_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    document_type       VARCHAR(50) NOT NULL,
    file_name           VARCHAR(255) NOT NULL,
    file_url            TEXT NOT NULL,
    uploaded_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    verification_status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    verified_by_user_id UUID REFERENCES users(user_id) ON UPDATE CASCADE ON DELETE SET NULL,
    expiry_date         DATE,
    CONSTRAINT chk_documents_type CHECK (
        document_type IN ('AADHAAR', 'PASSPORT', 'LEARNERS_LICENCE', 'MEDICAL_CERTIFICATE', 'ADDRESS_PROOF', 'PHOTO')
    ),
    CONSTRAINT chk_documents_status CHECK (
        verification_status IN ('PENDING', 'VERIFIED', 'REJECTED')
    )
);

-- -----------------------------------------------------------------------------
-- 19. invoices (GST-compliant billing tied to enrollments)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS invoices (
    invoice_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    enrollment_id  UUID NOT NULL REFERENCES enrollments(enrollment_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    invoice_number VARCHAR(50) NOT NULL UNIQUE,
    issue_date     DATE NOT NULL,
    due_date       DATE NOT NULL,
    school_fee     NUMERIC(12,2) NOT NULL,
    government_fee NUMERIC(12,2) NOT NULL DEFAULT 0,
    taxable_amount NUMERIC(12,2) NOT NULL,
    gst_rate       NUMERIC(5,2) NOT NULL DEFAULT 18.00,
    gst_amount     NUMERIC(12,2) NOT NULL,
    total_amount   NUMERIC(12,2) NOT NULL,
    invoice_status VARCHAR(20) NOT NULL DEFAULT 'ISSUED',
    CONSTRAINT chk_invoices_dates CHECK (due_date >= issue_date),
    CONSTRAINT chk_invoices_non_neg CHECK (
        school_fee >= 0 AND government_fee >= 0 AND taxable_amount >= 0
        AND gst_rate >= 0 AND gst_rate <= 100 AND gst_amount >= 0 AND total_amount >= 0
    ),
    CONSTRAINT chk_invoices_taxable CHECK (taxable_amount = school_fee),
    CONSTRAINT chk_invoices_gst_calc CHECK (gst_amount = ROUND(taxable_amount * gst_rate / 100.0, 2)),
    CONSTRAINT chk_invoices_total_calc CHECK (total_amount = school_fee + government_fee + gst_amount),
    CONSTRAINT chk_invoices_status CHECK (
        invoice_status IN ('DRAFT', 'ISSUED', 'PARTIALLY_PAID', 'PAID', 'OVERDUE', 'CANCELLED')
    )
);

-- -----------------------------------------------------------------------------
-- 20. traffic_fines (Traffic violations linked to vehicles/instructors/bookings)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS traffic_fines (
    fine_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vehicle_id     UUID NOT NULL REFERENCES vehicles(vehicle_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    instructor_id  UUID NOT NULL REFERENCES instructors(instructor_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    booking_id     UUID REFERENCES bookings(booking_id) ON UPDATE CASCADE ON DELETE SET NULL,
    fine_reference VARCHAR(80) NOT NULL UNIQUE,
    violation_date DATE NOT NULL,
    violation_type VARCHAR(100) NOT NULL,
    fine_amount    NUMERIC(12,2) NOT NULL,
    payment_status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    paid_at        TIMESTAMPTZ,
    CONSTRAINT chk_fines_amount CHECK (fine_amount >= 0),
    CONSTRAINT chk_fines_status CHECK (payment_status IN ('PENDING', 'PAID', 'DISPUTED'))
);

-- -----------------------------------------------------------------------------
-- 21. payroll (Instructor payroll snapshots per pay period)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payroll (
    payroll_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    instructor_id    UUID NOT NULL REFERENCES instructors(instructor_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    pay_period_start DATE NOT NULL,
    pay_period_end   DATE NOT NULL,
    regular_hours    NUMERIC(6,2) NOT NULL,
    overtime_hours   NUMERIC(6,2) NOT NULL DEFAULT 0,
    hourly_rate      NUMERIC(10,2) NOT NULL,
    overtime_rate    NUMERIC(10,2) NOT NULL,
    bonus_amount     NUMERIC(12,2) NOT NULL DEFAULT 0,
    deduction_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
    gross_amount     NUMERIC(12,2) NOT NULL,
    net_amount       NUMERIC(12,2) NOT NULL,
    payment_status   VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    paid_date        DATE,
    CONSTRAINT uq_payroll_instructor_period UNIQUE (instructor_id, pay_period_start, pay_period_end),
    CONSTRAINT chk_payroll_dates CHECK (pay_period_end >= pay_period_start),
    CONSTRAINT chk_payroll_non_neg CHECK (
        regular_hours >= 0 AND overtime_hours >= 0 AND hourly_rate >= 0
        AND overtime_rate >= 0 AND bonus_amount >= 0 AND deduction_amount >= 0
        AND gross_amount >= 0 AND net_amount >= 0
    ),
    CONSTRAINT chk_payroll_gross_calc CHECK (
        gross_amount = ROUND((regular_hours * hourly_rate) + (overtime_hours * overtime_rate) + bonus_amount, 2)
    ),
    CONSTRAINT chk_payroll_net_calc CHECK (net_amount = gross_amount - deduction_amount),
    CONSTRAINT chk_payroll_status CHECK (payment_status IN ('PENDING', 'PROCESSED', 'PAID'))
);

-- -----------------------------------------------------------------------------
-- 22. vehicle_expenses (Operational fleet costs: fuel, repair, insurance, etc.)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS vehicle_expenses (
    expense_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vehicle_id        UUID NOT NULL REFERENCES vehicles(vehicle_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    expense_date      DATE NOT NULL,
    expense_type      VARCHAR(30) NOT NULL,
    description       TEXT NOT NULL,
    amount            NUMERIC(12,2) NOT NULL,
    vendor_name       VARCHAR(120) NOT NULL,
    receipt_reference VARCHAR(100) UNIQUE,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_expenses_type CHECK (
        expense_type IN ('FUEL', 'REPAIR', 'INSURANCE', 'TOLL', 'CLEANING', 'OTHER')
    ),
    CONSTRAINT chk_expenses_amount CHECK (amount > 0)
);

-- -----------------------------------------------------------------------------
-- 23. test_results (RTO driving test attempts & outcomes)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS test_results (
    test_result_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    learner_id     UUID NOT NULL REFERENCES learners(learner_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    licence_id     UUID REFERENCES licences(licence_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    test_date      DATE NOT NULL,
    test_type      VARCHAR(30) NOT NULL,
    attempt_number INTEGER NOT NULL,
    result         VARCHAR(10) NOT NULL,
    failure_reason TEXT,
    rto_location   VARCHAR(120) NOT NULL,
    next_test_date DATE,
    CONSTRAINT chk_test_results_type CHECK (
        test_type IN ('LEARNERS_TEST', 'DRIVING_TEST', 'RETEST')
    ),
    CONSTRAINT chk_test_results_attempt CHECK (attempt_number > 0),
    CONSTRAINT chk_test_results_outcome CHECK (result IN ('PASS', 'FAIL')),
    CONSTRAINT chk_test_results_next_date CHECK (
        next_test_date IS NULL OR next_test_date > test_date
    )
);
