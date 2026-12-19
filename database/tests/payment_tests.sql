-- =============================================================================
-- FirstGear - Driving School Management ERP
-- File: database/tests/payment_tests.sql
-- Purpose: Validate payment, invoice GST/total math, and payroll calculations
-- =============================================================================

-- 1. Verify no non-positive payments exist
DO $$
DECLARE
    v_bad INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_bad FROM payments WHERE amount <= 0;
    IF v_bad > 0 THEN RAISE EXCEPTION 'FAIL: Found % payments with amount <= 0', v_bad; END IF;
    RAISE NOTICE 'PASS: All payments have positive amounts.';
END $$;

-- 2. Verify invoice GST and total calculation consistency
DO $$
DECLARE
    v_bad INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_bad
    FROM invoices
    WHERE gst_amount <> ROUND(taxable_amount * gst_rate / 100.0, 2)
       OR total_amount <> school_fee + government_fee + gst_amount;
    IF v_bad > 0 THEN RAISE EXCEPTION 'FAIL: Found % invoices with mismatched totals', v_bad; END IF;
    RAISE NOTICE 'PASS: All invoices match GST and total_amount formulas.';
END $$;

-- 3. Verify payroll gross and net calculation consistency
DO $$
DECLARE
    v_bad INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_bad
    FROM payroll
    WHERE gross_amount <> ROUND((regular_hours * hourly_rate) + (overtime_hours * overtime_rate) + bonus_amount, 2)
       OR net_amount <> gross_amount - deduction_amount;
    IF v_bad > 0 THEN RAISE EXCEPTION 'FAIL: Found % payroll rows with mismatched totals', v_bad; END IF;
    RAISE NOTICE 'PASS: All payroll records match gross and net salary formulas.';
END $$;

-- 4. Negative test: negative payment amount must be rejected
DO $$
BEGIN
    INSERT INTO payments (learner_id, enrollment_id, amount, payment_method, payment_status, transaction_reference)
    SELECT learner_id, enrollment_id, -100.00, 'CASH', 'PENDING', 'TXN-NEG-TEST'
    FROM enrollments LIMIT 1;
    RAISE EXCEPTION 'FAIL: Negative payment amount was not rejected!';
EXCEPTION
    WHEN check_violation THEN
        RAISE NOTICE 'PASS: chk_payments_amount rejected negative payment.';
END $$;
