-- Migration 011: Finance (Payments, Invoices & Payroll)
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

CREATE INDEX IF NOT EXISTS idx_payments_learner_id      ON payments(learner_id);
CREATE INDEX IF NOT EXISTS idx_payments_enrollment_id   ON payments(enrollment_id);
CREATE INDEX IF NOT EXISTS idx_payments_status_date     ON payments(payment_status, payment_date);
CREATE INDEX IF NOT EXISTS idx_invoices_enrollment_id   ON invoices(enrollment_id);
CREATE INDEX IF NOT EXISTS idx_invoices_status_due_date ON invoices(invoice_status, due_date);
CREATE INDEX IF NOT EXISTS idx_payroll_instructor_period ON payroll(instructor_id, pay_period_start, pay_period_end);
