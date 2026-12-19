// routes/payments.js
//
// GET  /api/payments                     history (office: all + filters; learner: own)
// GET  /api/payments/summary             admin/staff overview (totals, by method, by status)
// GET  /api/payments/balances            per-enrollment balances (office: all; learner: own)
// GET  /api/payments/config              which online provider is active (for the UI)
// GET  /api/payments/:id                 single payment (ownership enforced)
// GET  /api/payments/:id/receipt         downloadable PDF receipt (successful/refunded only)
// POST /api/payments/offline             record cash/card/UPI received at the desk (office)
// POST /api/payments/orders              start an online payment (learner own / office)
// POST /api/payments/verify              verify gateway signature -> mark successful
// POST /api/payments/:id/cancel          checkout closed / failed on the client -> mark failed
// POST /api/payments/:id/dev-complete    DEV_SANDBOX only: simulate gateway outcome
// POST /api/payments/:id/refund          admin refund
// POST /api/payments/webhooks/razorpay   Razorpay webhook (raw body, signature verified)

const express = require('express');
const { body, query: q, param } = require('express-validator');
const { query, withTransaction } = require('../config/db');
const {
  asyncHandler, validate, pagination, paged, sortClause, badRequest, forbidden, notFound, conflict, HttpError, money,
} = require('../lib/http');
const { authenticate, authorize, ROLES, isOffice } = require('../middleware/auth');
const providers = require('../services/payments/providers');
const svc = require('../services/payments/paymentService');
const { buildReceiptPdf } = require('../services/payments/receiptPdf');
const logger = require('../lib/logger');

const router = express.Router();

// ---------------------------------------------------------------------------
// Webhook (no JWT; authenticated by HMAC signature over the raw body).
// app.js mounts express.raw() for this exact path before express.json().
// ---------------------------------------------------------------------------
router.post(
  '/webhooks/razorpay',
  asyncHandler(async (req, res) => {
    if (!providers.razorpayConfigured() || !process.env.RAZORPAY_WEBHOOK_SECRET) {
      throw new HttpError(503, 'Razorpay webhooks are not configured on this server.');
    }
    const raw = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : '';
    const signature = req.get('x-razorpay-signature');
    if (!raw || !providers.razorpay.verifyWebhookSignature(raw, signature)) {
      logger.warn('Rejected Razorpay webhook with invalid signature', { requestId: req.id });
      throw badRequest('Invalid webhook signature.');
    }
    const event = JSON.parse(raw);
    const eventId = req.get('x-razorpay-event-id') || null;
    const entity = event?.payload?.payment?.entity;
    if (!entity?.order_id) return res.json({ success: true, ignored: true });

    await withTransaction(async (client) => {
      if (eventId) {
        const seen = await client.query('SELECT 1 FROM payment_events WHERE provider_event_id = $1', [eventId]);
        if (seen.rowCount) return;
      }
      const { rows } = await client.query(
        "SELECT id, amount FROM payments WHERE provider_order_id = $1 AND provider = 'RAZORPAY'",
        [entity.order_id]
      );
      const payment = rows[0];
      if (!payment) return;
      if (event.event === 'payment.captured' || event.event === 'order.paid') {
        if (Number(entity.amount) !== svc.toPaise(payment.amount)) {
          logger.error('Webhook amount mismatch', { paymentId: payment.id });
          return;
        }
        await svc.markSuccessful(client, payment.id, {
          providerPaymentId: entity.id,
          method: mapGatewayMethod(entity.method),
          source: 'webhook',
        });
      } else if (event.event === 'payment.failed') {
        await svc.markFailed(client, payment.id, entity.error_description || 'Payment failed at the gateway.', {
          source: 'webhook', providerPaymentId: entity.id,
        });
      }
      await svc.logEvent(client, payment.id, `WEBHOOK_${String(event.event).toUpperCase()}`, { event: event.event }, eventId);
    });
    res.json({ success: true });
  })
);

router.use(authenticate);

function mapGatewayMethod(method) {
  if (method === 'upi') return 'UPI';
  if (method === 'card') return 'CARD';
  return null; // keep the method the learner selected
}

const PAYMENT_SELECT = `
  SELECT p.id, p.learner_id, p.enrollment_id, p.amount, p.method, p.status, p.payment_date,
         p.transaction_id, p.provider, p.provider_order_id, p.provider_payment_id, p.receipt_number,
         p.failure_reason, p.refund_reason, p.refunded_at, p.notes, p.created_at, p.completed_at,
         u.name AS learner_name, u.email AS learner_email, u.phone AS learner_phone,
         c.name AS course_name, e.agreed_price, ru.name AS recorded_by_name
    FROM payments p
    JOIN learners l ON l.id = p.learner_id
    JOIN users u ON u.id = l.user_id
    JOIN enrollments e ON e.id = p.enrollment_id
    JOIN courses c ON c.id = e.course_id
    LEFT JOIN users ru ON ru.id = p.recorded_by`;

function shape(r, viewer) {
  const out = {
    id: r.id,
    learnerId: r.learner_id,
    enrollmentId: r.enrollment_id,
    amount: r.amount,
    method: r.method,
    status: r.status,
    paymentDate: r.payment_date,
    transactionId: r.transaction_id,
    provider: r.provider,
    providerPaymentId: r.provider_payment_id,
    receiptNumber: r.receipt_number,
    failureReason: r.failure_reason,
    refundReason: r.refund_reason,
    refundedAt: r.refunded_at,
    createdAt: r.created_at,
    completedAt: r.completed_at,
    learnerName: r.learner_name,
    courseName: r.course_name,
    hasReceipt: ['SUCCESS', 'REFUNDED'].includes(r.status) && Boolean(r.receipt_number),
  };
  if (isOffice(viewer)) {
    out.notes = r.notes;
    out.recordedBy = r.recorded_by_name;
    out.learnerEmail = r.learner_email;
    out.providerOrderId = r.provider_order_id;
  }
  return out;
}

async function loadPayment(id, client = { query }) {
  const { rows } = await client.query(`${PAYMENT_SELECT} WHERE p.id = $1`, [id]);
  return rows[0] || null;
}

function assertOwner(user, payment) {
  if (isOffice(user)) return;
  if (user.role === ROLES.LEARNER && payment.learner_id === user.learnerId) return;
  throw notFound('Payment not found.');
}

// ---------------------------------------------------------------------------
router.get(
  '/config',
  asyncHandler(async (_req, res) => {
    const provider = providers.activeOnlineProvider();
    res.json({
      success: true,
      data: {
        onlineProvider: provider,
        razorpayKeyId: provider === 'RAZORPAY' ? process.env.RAZORPAY_KEY_ID : null,
        devMode: provider === 'DEV_SANDBOX',
        onlinePaymentsAvailable: Boolean(provider),
        message: provider
          ? null
          : 'Online payments are not configured. Set RAZORPAY_KEY_ID/RAZORPAY_KEY_SECRET, or PAYMENT_DEV_MODE=true for local development.',
      },
    });
  })
);

router.get(
  '/',
  authorize(ROLES.ADMIN, ROLES.STAFF, ROLES.LEARNER),
  q('status').optional().isIn(['PENDING', 'SUCCESS', 'FAILED', 'REFUNDED']),
  q('method').optional().isIn(['CASH', 'CARD', 'UPI']),
  q(['learnerId', 'enrollmentId']).optional().isUUID(),
  q(['from', 'to']).optional().isISO8601(),
  validate,
  asyncHandler(async (req, res) => {
    const where = [];
    const params = [];
    const add = (sql, v) => {
      params.push(v);
      where.push(sql.replace('?', `$${params.length}`));
    };
    if (req.user.role === ROLES.LEARNER) add('p.learner_id = ?', req.user.learnerId);
    const { status, method, learnerId, enrollmentId, from, to, search } = req.query;
    if (status) add('p.status = ?', status);
    if (method) add('p.method = ?', method);
    if (learnerId && isOffice(req.user)) add('p.learner_id = ?', learnerId);
    if (enrollmentId) add('p.enrollment_id = ?', enrollmentId);
    if (from) add('p.payment_date >= ?::date', from.slice(0, 10));
    if (to) add('p.payment_date < (?::date + 1)', to.slice(0, 10));
    if (search && isOffice(req.user)) {
      params.push(`%${String(search).slice(0, 100)}%`);
      const n = params.length;
      where.push(`(u.name ILIKE $${n} OR p.transaction_id ILIKE $${n} OR p.receipt_number ILIKE $${n})`);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const order = sortClause(req, { date: 'p.payment_date', amount: 'p.amount', learner: 'u.name', status: 'p.status' }, 'p.payment_date DESC');
    const pg = pagination(req, { defaultSize: 25, maxSize: 200 });
    const [list, count] = await Promise.all([
      query(`${PAYMENT_SELECT} ${whereSql} ORDER BY ${order}, p.id LIMIT ${pg.limit} OFFSET ${pg.offset}`, params),
      query(
        `SELECT COUNT(*)::int AS total FROM payments p JOIN learners l ON l.id = p.learner_id
           JOIN users u ON u.id = l.user_id ${whereSql}`,
        params
      ),
    ]);
    res.json({ success: true, ...paged(list.rows.map((r) => shape(r, req.user)), count.rows[0].total, pg) });
  })
);

router.get(
  '/summary',
  authorize(ROLES.ADMIN, ROLES.STAFF),
  asyncHandler(async (_req, res) => {
    const [totals, byMethod, byStatus, monthly, outstanding] = await Promise.all([
      query(`SELECT
               COALESCE(SUM(amount) FILTER (WHERE status = 'SUCCESS'), 0) AS collected,
               COALESCE(SUM(amount) FILTER (WHERE status = 'REFUNDED'), 0) AS refunded,
               COUNT(*) FILTER (WHERE status = 'PENDING')::int AS pending_count,
               COUNT(*) FILTER (WHERE status = 'FAILED')::int AS failed_count,
               COALESCE(SUM(amount) FILTER (WHERE status = 'SUCCESS'
                 AND date_trunc('month', payment_date) = date_trunc('month', LOCALTIMESTAMP)), 0) AS collected_this_month
             FROM payments`),
      query(`SELECT method, COUNT(*)::int AS count, COALESCE(SUM(amount), 0) AS amount
               FROM payments WHERE status = 'SUCCESS' GROUP BY method ORDER BY method`),
      query('SELECT status, COUNT(*)::int AS count, COALESCE(SUM(amount), 0) AS amount FROM payments GROUP BY status ORDER BY status'),
      query(`SELECT to_char(date_trunc('month', payment_date), 'YYYY-MM') AS month, COALESCE(SUM(amount), 0) AS amount
               FROM payments WHERE status = 'SUCCESS' AND payment_date >= date_trunc('month', LOCALTIMESTAMP) - INTERVAL '11 months'
              GROUP BY 1 ORDER BY 1`),
      query(`SELECT COALESCE(SUM(GREATEST(e.agreed_price - COALESCE(p.paid, 0), 0)), 0) AS outstanding,
                    COUNT(*) FILTER (WHERE e.agreed_price - COALESCE(p.paid, 0) > 0)::int AS learners_with_balance
               FROM enrollments e
               LEFT JOIN (SELECT enrollment_id, SUM(amount) AS paid FROM payments WHERE status = 'SUCCESS' GROUP BY 1) p
                 ON p.enrollment_id = e.id`),
    ]);
    const t = totals.rows[0];
    res.json({
      success: true,
      data: {
        collected: t.collected,
        collectedThisMonth: t.collected_this_month,
        refunded: t.refunded,
        pendingCount: t.pending_count,
        failedCount: t.failed_count,
        outstanding: outstanding.rows[0].outstanding,
        learnersWithBalance: outstanding.rows[0].learners_with_balance,
        byMethod: byMethod.rows,
        byStatus: byStatus.rows,
        monthly: monthly.rows,
      },
    });
  })
);

router.get(
  '/balances',
  authorize(ROLES.ADMIN, ROLES.STAFF, ROLES.LEARNER),
  q('learnerId').optional().isUUID(),
  q('onlyOutstanding').optional().isBoolean(),
  validate,
  asyncHandler(async (req, res) => {
    const params = [];
    const where = [];
    if (req.user.role === ROLES.LEARNER) {
      params.push(req.user.learnerId);
      where.push(`e.learner_id = $${params.length}`);
    } else if (req.query.learnerId) {
      params.push(req.query.learnerId);
      where.push(`e.learner_id = $${params.length}`);
    }
    if (req.query.search && isOffice(req.user)) {
      params.push(`%${String(req.query.search).slice(0, 100)}%`);
      where.push(`(u.name ILIKE $${params.length} OR u.email ILIKE $${params.length})`);
    }
    if (String(req.query.onlyOutstanding) === 'true') where.push('e.agreed_price - COALESCE(p.paid, 0) > 0');
    const pg = pagination(req, { defaultSize: 50, maxSize: 500 });
    const base = `
      FROM enrollments e
      JOIN courses c ON c.id = e.course_id
      JOIN learners l ON l.id = e.learner_id
      JOIN users u ON u.id = l.user_id
      LEFT JOIN (SELECT enrollment_id,
                        SUM(amount) FILTER (WHERE status = 'SUCCESS') AS paid,
                        SUM(amount) FILTER (WHERE status = 'PENDING') AS pending,
                        MAX(payment_date) FILTER (WHERE status = 'SUCCESS') AS last_paid_at
                   FROM payments GROUP BY enrollment_id) p ON p.enrollment_id = e.id
      ${where.length ? `WHERE ${where.join(' AND ')}` : ''}`;
    const [list, count] = await Promise.all([
      query(
        `SELECT e.id AS enrollment_id, e.learner_id, u.name AS learner_name, c.name AS course_name,
                e.agreed_price, COALESCE(p.paid, 0) AS paid, COALESCE(p.pending, 0) AS pending,
                GREATEST(e.agreed_price - COALESCE(p.paid, 0), 0) AS balance,
                e.payment_status, e.status AS enrollment_status, e.enrolled_at, p.last_paid_at
           ${base}
          ORDER BY balance DESC, u.name LIMIT ${pg.limit} OFFSET ${pg.offset}`,
        params
      ),
      query(`SELECT COUNT(*)::int AS total ${base}`, params),
    ]);
    const data = list.rows.map((r) => ({
      enrollmentId: r.enrollment_id,
      learnerId: r.learner_id,
      learnerName: r.learner_name,
      courseName: r.course_name,
      agreedPrice: r.agreed_price,
      paid: r.paid,
      pending: r.pending,
      balance: r.balance,
      paymentStatus: r.payment_status,
      enrollmentStatus: r.enrollment_status,
      enrolledAt: r.enrolled_at,
      lastPaidAt: r.last_paid_at,
    }));
    res.json({ success: true, ...paged(data, count.rows[0].total, pg) });
  })
);

router.get(
  '/:id',
  authorize(ROLES.ADMIN, ROLES.STAFF, ROLES.LEARNER),
  param('id').isUUID(),
  validate,
  asyncHandler(async (req, res) => {
    const row = await loadPayment(req.params.id);
    if (!row) throw notFound('Payment not found.');
    assertOwner(req.user, row);
    res.json({ success: true, data: shape(row, req.user) });
  })
);

router.get(
  '/:id/receipt',
  authorize(ROLES.ADMIN, ROLES.STAFF, ROLES.LEARNER),
  param('id').isUUID(),
  validate,
  asyncHandler(async (req, res) => {
    const row = await loadPayment(req.params.id);
    if (!row) throw notFound('Payment not found.');
    assertOwner(req.user, row);
    if (!['SUCCESS', 'REFUNDED'].includes(row.status) || !row.receipt_number) {
      throw badRequest('Receipts are only available for successful payments.');
    }
    const totals = await query(
      "SELECT COALESCE(SUM(amount) FILTER (WHERE status = 'SUCCESS'), 0) AS paid FROM payments WHERE enrollment_id = $1",
      [row.enrollment_id]
    );
    const paid = totals.rows[0].paid;
    const fmt = (v) => (v ? new Date(v).toLocaleString('en-IN', { timeZone: process.env.APP_TIMEZONE || 'Asia/Kolkata' }) : '-');
    const pdf = buildReceiptPdf({
      receiptNumber: row.receipt_number,
      transactionId: row.transaction_id,
      paidAt: typeof row.payment_date === 'string' ? row.payment_date.replace('T', ' ').slice(0, 16) : fmt(row.payment_date),
      status: row.status === 'SUCCESS' ? 'Successful' : 'Refunded',
      method: row.method,
      providerPaymentId: row.provider_payment_id,
      learnerName: row.learner_name,
      learnerEmail: row.learner_email,
      learnerPhone: row.learner_phone,
      courseName: row.course_name,
      agreedPrice: row.agreed_price,
      amount: row.amount,
      totalPaid: paid,
      balance: money(Math.max(0, row.agreed_price - paid)),
      isRefund: row.status === 'REFUNDED',
      refundedAt: fmt(row.refunded_at),
      generatedAt: fmt(new Date()),
    });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${row.receipt_number}.pdf"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(pdf);
  })
);

// ---------------------------------------------------------------------------
const amountRule = body('amount')
  .isFloat({ gt: 0, max: 10000000 })
  .withMessage('Enter an amount greater than zero.')
  .custom((v) => Math.abs(Math.round(Number(v) * 100) - Number(v) * 100) < 1e-6)
  .withMessage('Amount can have at most two decimal places.');
const idempotencyRule = body('idempotencyKey')
  .isString()
  .isLength({ min: 8, max: 100 })
  .withMessage('idempotencyKey (8-100 chars) is required to prevent duplicate payments.');

router.post(
  '/offline',
  authorize(ROLES.ADMIN, ROLES.STAFF),
  body('enrollmentId').isUUID().withMessage('Select an enrollment.'),
  amountRule,
  body('method').isIn(['CASH', 'CARD', 'UPI']).withMessage('Method must be CASH, CARD or UPI.'),
  idempotencyRule,
  body('reference').optional({ values: 'null' }).isString().isLength({ max: 100 }),
  body('notes').optional({ values: 'null' }).isString().isLength({ max: 500 }),
  validate,
  asyncHandler(async (req, res) => {
    const existing = await query('SELECT id FROM payments WHERE idempotency_key = $1', [req.body.idempotencyKey]);
    if (existing.rows[0]) {
      // Same request submitted twice (double-click / retry): return the original.
      return res.json({ success: true, duplicate: true, data: shape(await loadPayment(existing.rows[0].id), req.user) });
    }
    const id = await withTransaction(async (client) => {
      const position = await svc.lockEnrollment(client, req.body.enrollmentId);
      const amountPaise = svc.toPaise(req.body.amount);
      svc.assertAmountAllowed(position, amountPaise, { reservePending: true });
      const notes = [req.body.reference ? `Ref: ${req.body.reference}` : null, req.body.notes || null].filter(Boolean).join(' | ') || null;
      const { rows } = await client.query(
        `INSERT INTO payments (learner_id, enrollment_id, amount, method, status, payment_date, transaction_id,
                               provider, idempotency_key, receipt_number, recorded_by, notes, completed_at)
         VALUES ($1, $2, $3, $4, 'SUCCESS', NOW(), $5, 'OFFLINE', $6, $7, $8, $9, NOW()) RETURNING id`,
        [position.learner_id, position.id, svc.toRupees(amountPaise), req.body.method, svc.newTransactionId(),
          req.body.idempotencyKey, svc.newReceiptNumber(), req.user.id, notes]
      );
      await svc.refreshEnrollmentPaymentStatus(client, position.id);
      await svc.logEvent(client, rows[0].id, 'OFFLINE_PAYMENT_RECORDED', { by: req.user.id, method: req.body.method });
      return rows[0].id;
    });
    res.status(201).json({ success: true, message: 'Payment recorded.', data: shape(await loadPayment(id), req.user) });
  })
);

router.post(
  '/orders',
  authorize(ROLES.ADMIN, ROLES.STAFF, ROLES.LEARNER),
  body('enrollmentId').isUUID().withMessage('Select an enrollment.'),
  amountRule,
  body('method').optional().isIn(['CARD', 'UPI']),
  idempotencyRule,
  validate,
  asyncHandler(async (req, res) => {
    const providerName = providers.activeOnlineProvider();
    if (!providerName) {
      throw new HttpError(503, 'Online payments are not configured on this server. Please pay at the office or contact the administrator.');
    }
    const provider = providers.getProvider(providerName);

    const existing = await query('SELECT id, status FROM payments WHERE idempotency_key = $1', [req.body.idempotencyKey]);
    if (existing.rows[0]) {
      const row = await loadPayment(existing.rows[0].id);
      assertOwner(req.user, row);
      if (row.status !== 'PENDING') throw conflict(`This checkout was already ${row.status.toLowerCase()}. Start a new payment.`);
      return res.json({ success: true, duplicate: true, data: { payment: shape(row, req.user), checkout: checkoutPayload(row, providerName) } });
    }

    // Reserve the amount and create the PENDING row before calling the gateway.
    const pending = await withTransaction(async (client) => {
      const position = await svc.lockEnrollment(client, req.body.enrollmentId);
      if (req.user.role === ROLES.LEARNER && position.learner_id !== req.user.learnerId) throw notFound('Enrollment not found.');
      const amountPaise = svc.toPaise(req.body.amount);
      svc.assertAmountAllowed(position, amountPaise, { reservePending: true });
      const { rows } = await client.query(
        `INSERT INTO payments (learner_id, enrollment_id, amount, method, status, payment_date, transaction_id,
                               provider, idempotency_key, recorded_by)
         VALUES ($1, $2, $3, $4, 'PENDING', NOW(), $5, $6, $7, $8) RETURNING id, transaction_id`,
        [position.learner_id, position.id, svc.toRupees(amountPaise), req.body.method || 'UPI', svc.newTransactionId(),
          providerName, req.body.idempotencyKey, isOffice(req.user) ? req.user.id : null]
      );
      return { ...rows[0], amountPaise, courseName: position.course_name };
    });

    let order;
    try {
      order = await provider.createOrder({
        amountPaise: pending.amountPaise,
        receipt: pending.transaction_id.slice(0, 40),
        notes: { paymentId: pending.id, enrollmentId: req.body.enrollmentId },
      });
    } catch (err) {
      await withTransaction((client) => svc.markFailed(client, pending.id, `Could not create gateway order: ${err.message}`, { source: 'order' }));
      throw err;
    }
    await query('UPDATE payments SET provider_order_id = $1, updated_at = NOW() WHERE id = $2', [order.providerOrderId, pending.id]);
    const row = await loadPayment(pending.id);
    res.status(201).json({ success: true, data: { payment: shape(row, req.user), checkout: checkoutPayload(row, providerName) } });
  })
);

function checkoutPayload(row, providerName) {
  return {
    provider: providerName,
    keyId: providerName === 'RAZORPAY' ? process.env.RAZORPAY_KEY_ID : null,
    orderId: row.provider_order_id,
    amountPaise: svc.toPaise(row.amount),
    currency: 'INR',
    name: 'FirstGear Driving School',
    description: `${row.course_name} - course fee`,
    prefill: { name: row.learner_name, email: row.learner_email, contact: row.learner_phone },
    preferredMethod: row.method === 'CARD' ? 'card' : 'upi',
    sandbox: providerName === 'DEV_SANDBOX',
  };
}

router.post(
  '/verify',
  authorize(ROLES.ADMIN, ROLES.STAFF, ROLES.LEARNER),
  body('paymentId').isUUID(),
  body('providerOrderId').isString().notEmpty(),
  body('providerPaymentId').isString().notEmpty(),
  body('signature').isString().notEmpty(),
  validate,
  asyncHandler(async (req, res) => {
    const row = await loadPayment(req.body.paymentId);
    if (!row) throw notFound('Payment not found.');
    assertOwner(req.user, row);
    if (row.provider_order_id !== req.body.providerOrderId) throw badRequest('Order reference does not match this payment.');
    const provider = providers.getProvider(row.provider);
    if (!provider) throw badRequest('This payment was not made through an online gateway.');

    if (!provider.verifyCheckoutSignature(req.body)) {
      await withTransaction((client) => svc.logEvent(client, row.id, 'SIGNATURE_REJECTED', { providerPaymentId: req.body.providerPaymentId }));
      logger.warn('Payment signature verification failed', { paymentId: row.id, userId: req.user.id });
      throw badRequest('Payment verification failed. If money was deducted, it will be reconciled automatically or refunded.');
    }

    let method = null;
    if (row.provider === 'RAZORPAY') {
      // Cross-check with the gateway: status, order and amount must match.
      let gw = await providers.razorpay.fetchPayment(req.body.providerPaymentId);
      if (gw.order_id !== row.provider_order_id || Number(gw.amount) !== svc.toPaise(row.amount)) {
        throw badRequest('Gateway payment details do not match this order.');
      }
      if (gw.status === 'failed') {
        await withTransaction((client) => svc.markFailed(client, row.id, gw.error_description || 'Payment failed at the gateway.', { source: 'verify' }));
        throw badRequest('The payment failed at the gateway.');
      }
      if (gw.status !== 'captured' && gw.status !== 'authorized') {
        return res.status(202).json({
          success: true,
          message: 'Payment is still processing. Its status will update automatically once the gateway confirms it.',
          data: shape(row, req.user),
        });
      }
      method = mapGatewayMethod(gw.method);
    }

    const result = await withTransaction((client) =>
      svc.markSuccessful(client, row.id, { providerPaymentId: req.body.providerPaymentId, method, source: 'checkout' })
    );
    res.json({
      success: true,
      message: result.alreadyProcessed ? 'Payment already confirmed.' : 'Payment successful.',
      data: shape(await loadPayment(row.id), req.user),
    });
  })
);

router.post(
  '/:id/cancel',
  authorize(ROLES.ADMIN, ROLES.STAFF, ROLES.LEARNER),
  param('id').isUUID(),
  body('reason').optional({ values: 'null' }).isString().isLength({ max: 300 }),
  validate,
  asyncHandler(async (req, res) => {
    const row = await loadPayment(req.params.id);
    if (!row) throw notFound('Payment not found.');
    assertOwner(req.user, row);
    // Only ever moves PENDING -> FAILED; a client can never mark a payment successful here.
    await withTransaction((client) => svc.markFailed(client, row.id, req.body.reason || 'Checkout was closed before payment completed.', { source: 'client' }));
    res.json({ success: true, data: shape(await loadPayment(row.id), req.user) });
  })
);

router.post(
  '/:id/dev-complete',
  authorize(ROLES.ADMIN, ROLES.STAFF, ROLES.LEARNER),
  param('id').isUUID(),
  body('outcome').isIn(['success', 'failure']),
  validate,
  asyncHandler(async (req, res) => {
    if (!providers.devSandboxEnabled()) throw forbidden('The development payment sandbox is disabled.');
    const row = await loadPayment(req.params.id);
    if (!row) throw notFound('Payment not found.');
    assertOwner(req.user, row);
    if (row.provider !== 'DEV_SANDBOX') throw badRequest('This payment is not a sandbox payment.');
    if (row.status !== 'PENDING') throw conflict(`This payment is already ${row.status.toLowerCase()}.`);
    if (req.body.outcome === 'failure') {
      await withTransaction((client) => svc.markFailed(client, row.id, 'Simulated failure (development sandbox).', { source: 'dev-sandbox' }));
      return res.json({ success: true, data: { simulated: true, outcome: 'failure' } });
    }
    // Behaves like a gateway: returns a signed result the client must submit to /verify.
    const sim = providers.devSandbox.simulate(row.provider_order_id);
    res.json({ success: true, data: { simulated: true, outcome: 'success', providerOrderId: row.provider_order_id, ...sim } });
  })
);

router.post(
  '/:id/refund',
  authorize(ROLES.ADMIN),
  param('id').isUUID(),
  body('reason').isString().trim().isLength({ min: 3, max: 500 }).withMessage('Give a reason for the refund (3-500 characters).'),
  validate,
  asyncHandler(async (req, res) => {
    await withTransaction(async (client) => {
      const { rows } = await client.query('SELECT * FROM payments WHERE id = $1 FOR UPDATE', [req.params.id]);
      const p = rows[0];
      if (!p) throw notFound('Payment not found.');
      if (p.status !== 'SUCCESS') throw conflict(`Only successful payments can be refunded (this one is ${p.status.toLowerCase()}).`);
      let providerRefundId = null;
      if (p.provider === 'RAZORPAY') {
        if (!providers.razorpayConfigured()) throw new HttpError(503, 'Razorpay is not configured; cannot refund a gateway payment.');
        const r = await providers.razorpay.refund({
          providerPaymentId: p.provider_payment_id,
          amountPaise: svc.toPaise(p.amount),
          notes: { reason: req.body.reason.slice(0, 200) },
        });
        providerRefundId = r.providerRefundId;
      }
      await client.query(
        `UPDATE payments SET status = 'REFUNDED', refund_reason = $2, refunded_at = NOW(), provider_refund_id = $3, updated_at = NOW()
          WHERE id = $1`,
        [p.id, req.body.reason, providerRefundId]
      );
      await svc.refreshEnrollmentPaymentStatus(client, p.enrollment_id);
      await svc.logEvent(client, p.id, 'REFUNDED', { by: req.user.id, providerRefundId });
    });
    res.json({ success: true, message: 'Payment refunded.', data: shape(await loadPayment(req.params.id), req.user) });
  })
);

module.exports = router;
