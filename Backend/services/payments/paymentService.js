// services/payments/paymentService.js
// Transactional payment logic shared by the payment routes and webhooks.
//
// Money is handled in integer paise to avoid floating-point drift.
// Balance = agreed_price - SUM(amount of SUCCESS payments).
// PENDING online orders younger than PAYMENT_PENDING_TTL_MINUTES reserve part
// of the balance so two simultaneous checkouts cannot overpay; older pending
// orders are expired (marked FAILED) the next time the enrollment is touched.

const crypto = require('crypto');
const { badRequest, conflict, notFound } = require('../../lib/http');
const logger = require('../../lib/logger');

const PENDING_TTL_MINUTES = Number(process.env.PAYMENT_PENDING_TTL_MINUTES) || 30;
const toPaise = (rupees) => Math.round(Number(rupees) * 100);
const toRupees = (paise) => Math.round(paise) / 100;

/** YYYYMMDD in the school's time zone (so ids match the local business date). */
function localDateStamp() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: process.env.APP_TIMEZONE || 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date());
  return parts.replace(/-/g, '');
}
function newTransactionId() {
  return `FG-TXN-${localDateStamp()}-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
}
function newReceiptNumber() {
  return `RCPT-${localDateStamp()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

async function expireStalePending(client, enrollmentId) {
  await client.query(
    `UPDATE payments
        SET status = 'FAILED', failure_reason = 'Checkout expired before payment was confirmed.',
            completed_at = NOW(), updated_at = NOW()
      WHERE enrollment_id = $1 AND status = 'PENDING'
        AND created_at < NOW() - make_interval(mins => $2)`,
    [enrollmentId, PENDING_TTL_MINUTES]
  );
}

/** Locks the enrollment row and returns its money position in paise. */
async function lockEnrollment(client, enrollmentId) {
  const { rows } = await client.query(
    `SELECT e.id, e.learner_id, e.agreed_price, e.status, c.name AS course_name
       FROM enrollments e JOIN courses c ON c.id = e.course_id
      WHERE e.id = $1 FOR UPDATE OF e`,
    [enrollmentId]
  );
  const enrollment = rows[0];
  if (!enrollment) throw notFound('Enrollment not found.');
  await expireStalePending(client, enrollmentId);
  const sums = await client.query(
    `SELECT COALESCE(SUM(amount) FILTER (WHERE status = 'SUCCESS'), 0) AS paid,
            COALESCE(SUM(amount) FILTER (WHERE status = 'PENDING'), 0) AS pending
       FROM payments WHERE enrollment_id = $1`,
    [enrollmentId]
  );
  const agreed = toPaise(enrollment.agreed_price);
  const paid = toPaise(sums.rows[0].paid);
  const pending = toPaise(sums.rows[0].pending);
  return { ...enrollment, agreedPaise: agreed, paidPaise: paid, pendingPaise: pending, balancePaise: agreed - paid };
}

function assertAmountAllowed(position, amountPaise, { reservePending }) {
  if (!Number.isInteger(amountPaise) || amountPaise <= 0) throw badRequest('Amount must be greater than zero.');
  if (position.balancePaise <= 0) throw conflict('This enrollment is already fully paid.');
  const available = position.balancePaise - (reservePending ? position.pendingPaise : 0);
  if (available <= 0) {
    throw conflict('A payment for the remaining balance is already in progress. Complete it or wait a few minutes before retrying.');
  }
  if (amountPaise > available) {
    throw badRequest(`Amount exceeds the outstanding balance of Rs. ${toRupees(available).toFixed(2)}.`, [
      { field: 'amount', message: `Maximum allowed is ${toRupees(available).toFixed(2)}.` },
    ]);
  }
}

/** Re-derives enrollments.payment_status from successful payments. */
async function refreshEnrollmentPaymentStatus(client, enrollmentId) {
  await client.query(
    `UPDATE enrollments e
        SET payment_status = CASE
              WHEN p.paid <= 0 THEN 'UNPAID'
              WHEN p.paid >= e.agreed_price THEN 'PAID'
              ELSE 'PARTIAL' END,
            updated_at = NOW()
       FROM (SELECT COALESCE(SUM(amount) FILTER (WHERE status = 'SUCCESS'), 0) AS paid
               FROM payments WHERE enrollment_id = $1) p
      WHERE e.id = $1`,
    [enrollmentId]
  );
}

async function logEvent(client, paymentId, eventType, payload = {}, providerEventId = null) {
  await client.query(
    `INSERT INTO payment_events (payment_id, event_type, payload, provider_event_id)
     VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING`,
    [paymentId, eventType, JSON.stringify(payload), providerEventId]
  );
}

/**
 * Marks a payment successful after the gateway signature has been verified.
 * Idempotent: calling it twice for the same payment is a no-op.
 */
async function markSuccessful(client, paymentId, { providerPaymentId, method, source }) {
  const { rows } = await client.query('SELECT * FROM payments WHERE id = $1 FOR UPDATE', [paymentId]);
  const payment = rows[0];
  if (!payment) throw notFound('Payment not found.');
  if (payment.status === 'SUCCESS') return { payment, alreadyProcessed: true };
  if (payment.status === 'REFUNDED') throw conflict('This payment has been refunded and cannot be confirmed again.');

  // Lock the enrollment so the balance check and status update are consistent.
  const position = await lockEnrollment(client, payment.enrollment_id);
  const amountPaise = toPaise(payment.amount);
  const exceeds = amountPaise > position.balancePaise;
  if (exceeds) {
    // Money was genuinely captured by the gateway; record it but flag it for a refund.
    logger.warn('Captured payment exceeds outstanding balance; flagged for refund review', {
      paymentId, enrollmentId: payment.enrollment_id,
    });
  }

  const updated = await client.query(
    `UPDATE payments
        SET status = 'SUCCESS', provider_payment_id = COALESCE($2, provider_payment_id),
            method = COALESCE($3, method), receipt_number = COALESCE(receipt_number, $4),
            failure_reason = NULL, completed_at = NOW(), payment_date = NOW(), updated_at = NOW(),
            notes = CASE WHEN $5 THEN CONCAT_WS(' ', notes, '[Exceeds outstanding balance - refund review required]') ELSE notes END
      WHERE id = $1 RETURNING *`,
    [paymentId, providerPaymentId || null, method || null, newReceiptNumber(), exceeds]
  );
  await refreshEnrollmentPaymentStatus(client, payment.enrollment_id);
  await logEvent(client, paymentId, 'PAYMENT_SUCCEEDED', { source, providerPaymentId });
  return { payment: updated.rows[0], alreadyProcessed: false };
}

async function markFailed(client, paymentId, reason, { source, providerPaymentId } = {}) {
  const { rows } = await client.query('SELECT * FROM payments WHERE id = $1 FOR UPDATE', [paymentId]);
  const payment = rows[0];
  if (!payment) throw notFound('Payment not found.');
  if (payment.status !== 'PENDING') return { payment, alreadyProcessed: true };
  const updated = await client.query(
    `UPDATE payments SET status = 'FAILED', failure_reason = $2, provider_payment_id = COALESCE($3, provider_payment_id),
            completed_at = NOW(), updated_at = NOW()
      WHERE id = $1 RETURNING *`,
    [paymentId, String(reason || 'Payment was not completed.').slice(0, 500), providerPaymentId || null]
  );
  await logEvent(client, paymentId, 'PAYMENT_FAILED', { source, reason });
  return { payment: updated.rows[0], alreadyProcessed: false };
}

module.exports = {
  PENDING_TTL_MINUTES,
  toPaise,
  toRupees,
  newTransactionId,
  newReceiptNumber,
  lockEnrollment,
  assertAmountAllowed,
  refreshEnrollmentPaymentStatus,
  markSuccessful,
  markFailed,
  logEvent,
};
