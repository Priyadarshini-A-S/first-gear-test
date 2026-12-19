-- Migration 002: Learners & Documents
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

CREATE INDEX IF NOT EXISTS idx_documents_learner_status ON documents(learner_id, verification_status);
