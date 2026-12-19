-- Migration 009: Licences & Test Results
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

CREATE INDEX IF NOT EXISTS idx_licences_learner_id     ON licences(learner_id);
CREATE INDEX IF NOT EXISTS idx_test_results_learner_id ON test_results(learner_id);
CREATE INDEX IF NOT EXISTS idx_test_results_licence_id ON test_results(licence_id);
