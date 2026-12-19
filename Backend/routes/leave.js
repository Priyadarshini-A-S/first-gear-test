// routes/leave.js — leave requests (staff/instructors) and learner absence notices.
//
// GET   /api/leave                 Admin: all requests (filters); others: their own
// POST  /api/leave                 create own request (kind derived from role)
// POST  /api/leave/:id/cancel      requester cancels a PENDING request
// PATCH /api/leave/:id/decision    Admin approves / rejects

const express = require('express');
const { body, param, query: q } = require('express-validator');
const { query, withTransaction } = require('../config/db');
const { asyncHandler, validate, pagination, paged, badRequest, notFound, conflict, forbidden } = require('../lib/http');
const { authenticate, authorize, ROLES } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

const SELECT = `
  SELECT r.*, u.name AS requester_name, u.email AS requester_email, u.role AS requester_role,
         d.name AS decided_by_name, i.id AS instructor_id,
         CASE WHEN i.id IS NOT NULL THEN (
           SELECT COUNT(*) FROM bookings b WHERE b.instructor_id = i.id AND b.status = 'SCHEDULED'
              AND b.start_at::date BETWEEN r.from_date AND r.to_date)::int END AS affected_instructor_lessons,
         CASE WHEN l.id IS NOT NULL THEN (
           SELECT COUNT(*) FROM bookings b WHERE b.learner_id = l.id AND b.status = 'SCHEDULED'
              AND b.start_at::date BETWEEN r.from_date AND r.to_date)::int END AS affected_learner_lessons
    FROM leave_requests r
    JOIN users u ON u.id = r.requester_user_id
    LEFT JOIN users d ON d.id = r.decided_by
    LEFT JOIN instructors i ON i.user_id = u.id
    LEFT JOIN learners l ON l.user_id = u.id`;

const shape = (r) => ({
  id: r.id,
  kind: r.kind,
  requesterUserId: r.requester_user_id,
  requesterName: r.requester_name,
  requesterEmail: r.requester_email,
  requesterRole: r.requester_role,
  fromDate: r.from_date,
  toDate: r.to_date,
  reason: r.reason,
  status: r.status,
  decidedBy: r.decided_by_name,
  decidedAt: r.decided_at,
  decisionRemarks: r.decision_remarks,
  createdAt: r.created_at,
  affectedLessons: r.affected_instructor_lessons ?? r.affected_learner_lessons ?? 0,
});

router.get(
  '/',
  q('status').optional().isIn(['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED']),
  q('kind').optional().isIn(['EMPLOYEE_LEAVE', 'LEARNER_ABSENCE']),
  validate,
  asyncHandler(async (req, res) => {
    const where = [];
    const params = [];
    if (req.user.role !== ROLES.ADMIN) {
      params.push(req.user.id);
      where.push(`r.requester_user_id = $${params.length}`);
    }
    if (req.query.status) {
      params.push(req.query.status);
      where.push(`r.status = $${params.length}`);
    }
    if (req.query.kind) {
      params.push(req.query.kind);
      where.push(`r.kind = $${params.length}`);
    }
    if (req.query.search && req.user.role === ROLES.ADMIN) {
      params.push(`%${String(req.query.search).slice(0, 100)}%`);
      where.push(`(u.name ILIKE $${params.length} OR r.reason ILIKE $${params.length})`);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const pg = pagination(req, { defaultSize: 25 });
    const [list, count] = await Promise.all([
      query(`${SELECT} ${whereSql} ORDER BY (r.status = 'PENDING') DESC, r.from_date DESC, r.id LIMIT ${pg.limit} OFFSET ${pg.offset}`, params),
      query(`SELECT COUNT(*)::int AS total FROM leave_requests r JOIN users u ON u.id = r.requester_user_id ${whereSql}`, params),
    ]);
    res.json({ success: true, ...paged(list.rows.map(shape), count.rows[0].total, pg) });
  })
);

router.post(
  '/',
  authorize(ROLES.STAFF, ROLES.INSTRUCTOR, ROLES.LEARNER),
  body('fromDate').isISO8601({ strict: true }).withMessage('Choose a start date.'),
  body('toDate').isISO8601({ strict: true }).withMessage('Choose an end date.'),
  body('reason').isString().trim().isLength({ min: 3, max: 500 }).withMessage('Give a reason (3-500 characters).'),
  validate,
  asyncHandler(async (req, res) => {
    const { fromDate, toDate, reason } = req.body;
    if (toDate < fromDate) throw badRequest('End date must be on or after the start date.');
    const past = await query('SELECT $1::date < CURRENT_DATE AS past', [fromDate]);
    if (past.rows[0].past) throw badRequest('Requests must start today or later.');
    const kind = req.user.role === ROLES.LEARNER ? 'LEARNER_ABSENCE' : 'EMPLOYEE_LEAVE';
    const id = await withTransaction(async (client) => {
      const overlap = await client.query(
        `SELECT 1 FROM leave_requests WHERE requester_user_id = $1 AND status IN ('PENDING', 'APPROVED')
            AND from_date <= $3 AND $2 <= to_date`,
        [req.user.id, fromDate, toDate]
      );
      if (overlap.rowCount) throw conflict('You already have a pending or approved request covering some of these dates.');
      const { rows } = await client.query(
        `INSERT INTO leave_requests (requester_user_id, kind, from_date, to_date, reason) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [req.user.id, kind, fromDate, toDate, reason.trim()]
      );
      return rows[0].id;
    });
    const { rows } = await query(`${SELECT} WHERE r.id = $1`, [id]);
    res.status(201).json({ success: true, data: shape(rows[0]) });
  })
);

router.post(
  '/:id/cancel',
  param('id').isUUID(),
  validate,
  asyncHandler(async (req, res) => {
    const r = await query(
      `UPDATE leave_requests SET status = 'CANCELLED', updated_at = NOW()
        WHERE id = $1 AND requester_user_id = $2 AND status = 'PENDING' RETURNING id`,
      [req.params.id, req.user.id]
    );
    if (!r.rowCount) {
      const exists = await query('SELECT requester_user_id, status FROM leave_requests WHERE id = $1', [req.params.id]);
      if (!exists.rows[0] || exists.rows[0].requester_user_id !== req.user.id) throw notFound('Request not found.');
      throw conflict(`Only pending requests can be cancelled (this one is ${exists.rows[0].status.toLowerCase()}).`);
    }
    const { rows } = await query(`${SELECT} WHERE r.id = $1`, [req.params.id]);
    res.json({ success: true, data: shape(rows[0]) });
  })
);

router.patch(
  '/:id/decision',
  authorize(ROLES.ADMIN),
  param('id').isUUID(),
  body('status').isIn(['APPROVED', 'REJECTED']),
  body('remarks').optional({ values: 'null' }).isString().isLength({ max: 500 }),
  validate,
  asyncHandler(async (req, res) => {
    const current = await query('SELECT requester_user_id, status FROM leave_requests WHERE id = $1', [req.params.id]);
    if (!current.rows[0]) throw notFound('Request not found.');
    if (current.rows[0].requester_user_id === req.user.id) throw forbidden('You cannot decide your own request.');
    if (current.rows[0].status !== 'PENDING') throw conflict(`This request is already ${current.rows[0].status.toLowerCase()}.`);
    await query(
      `UPDATE leave_requests SET status = $1, decision_remarks = $2, decided_by = $3, decided_at = NOW(), updated_at = NOW()
        WHERE id = $4 AND status = 'PENDING'`,
      [req.body.status, req.body.remarks || null, req.user.id, req.params.id]
    );
    const { rows } = await query(`${SELECT} WHERE r.id = $1`, [req.params.id]);
    res.json({ success: true, data: shape(rows[0]) });
  })
);

module.exports = router;
