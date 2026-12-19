// routes/enrollments.js
// GET   /api/enrollments          office: all (filters); learner: own
// POST  /api/enrollments          office: enroll a learner in a course
// PATCH /api/enrollments/:id      office: status (ACTIVE/PAUSED/COMPLETED) or agreed price

const express = require('express');
const { body, param, query: q } = require('express-validator');
const { query, withTransaction } = require('../config/db');
const { asyncHandler, validate, pagination, paged, badRequest, notFound, conflict, money } = require('../lib/http');
const { authenticate, authorize, ROLES } = require('../middleware/auth');
const { refreshEnrollmentPaymentStatus } = require('../services/payments/paymentService');

const router = express.Router();
router.use(authenticate);

const SELECT = `
  SELECT e.*, c.name AS course_name, c.vehicle_type, u.name AS learner_name,
         COALESCE((SELECT SUM(amount) FROM payments p WHERE p.enrollment_id = e.id AND p.status = 'SUCCESS'), 0) AS paid
    FROM enrollments e
    JOIN courses c ON c.id = e.course_id
    JOIN learners l ON l.id = e.learner_id
    JOIN users u ON u.id = l.user_id`;

const shape = (r) => ({
  id: r.id,
  learnerId: r.learner_id,
  learnerName: r.learner_name,
  courseId: r.course_id,
  courseName: r.course_name,
  vehicleType: r.vehicle_type,
  enrolledAt: r.enrolled_at,
  totalLessons: r.total_lessons,
  completedLessons: r.completed_lessons,
  agreedPrice: r.agreed_price,
  paid: r.paid,
  balance: money(Math.max(0, r.agreed_price - r.paid)),
  status: r.status,
  paymentStatus: r.payment_status,
});

router.get(
  '/',
  authorize(ROLES.ADMIN, ROLES.STAFF, ROLES.LEARNER),
  q('learnerId').optional().isUUID(),
  q('status').optional().isIn(['ACTIVE', 'PAUSED', 'COMPLETED']),
  validate,
  asyncHandler(async (req, res) => {
    const where = [];
    const params = [];
    const learnerId = req.user.role === ROLES.LEARNER ? req.user.learnerId : req.query.learnerId;
    if (learnerId) {
      params.push(learnerId);
      where.push(`e.learner_id = $${params.length}`);
    }
    if (req.query.status) {
      params.push(req.query.status);
      where.push(`e.status = $${params.length}`);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const pg = pagination(req, { defaultSize: 50, maxSize: 500 });
    const [list, count] = await Promise.all([
      query(`${SELECT} ${whereSql} ORDER BY e.enrolled_at DESC, e.id LIMIT ${pg.limit} OFFSET ${pg.offset}`, params),
      query(`SELECT COUNT(*)::int AS total FROM enrollments e ${whereSql}`, params),
    ]);
    res.json({ success: true, ...paged(list.rows.map(shape), count.rows[0].total, pg) });
  })
);

router.post(
  '/',
  authorize(ROLES.ADMIN, ROLES.STAFF),
  body('learnerId').isUUID().withMessage('Select a learner.'),
  body('courseId').isUUID().withMessage('Select a course.'),
  body('agreedPrice').optional({ values: 'null' }).isFloat({ min: 0 }),
  validate,
  asyncHandler(async (req, res) => {
    const id = await withTransaction(async (client) => {
      const course = await client.query('SELECT * FROM courses WHERE id = $1', [req.body.courseId]);
      if (!course.rows[0]) throw badRequest('Course not found.');
      const learner = await client.query('SELECT id FROM learners WHERE id = $1 FOR UPDATE', [req.body.learnerId]);
      if (!learner.rows[0]) throw badRequest('Learner not found.');
      const dup = await client.query(
        "SELECT 1 FROM enrollments WHERE learner_id = $1 AND course_id = $2 AND status IN ('ACTIVE', 'PAUSED')",
        [req.body.learnerId, req.body.courseId]
      );
      if (dup.rowCount) throw conflict('This learner is already enrolled in this course.');
      const { rows } = await client.query(
        `INSERT INTO enrollments (learner_id, course_id, total_lessons, agreed_price, status, payment_status)
         VALUES ($1, $2, $3, $4, 'ACTIVE', 'UNPAID') RETURNING id`,
        [req.body.learnerId, req.body.courseId, course.rows[0].total_lessons, req.body.agreedPrice ?? course.rows[0].price]
      );
      await refreshEnrollmentPaymentStatus(client, rows[0].id);
      return rows[0].id;
    });
    const { rows } = await query(`${SELECT} WHERE e.id = $1`, [id]);
    res.status(201).json({ success: true, message: 'Learner enrolled.', data: shape(rows[0]) });
  })
);

router.patch(
  '/:id',
  authorize(ROLES.ADMIN, ROLES.STAFF),
  param('id').isUUID(),
  body('status').optional().isIn(['ACTIVE', 'PAUSED', 'COMPLETED']),
  body('agreedPrice').optional().isFloat({ min: 0 }),
  validate,
  asyncHandler(async (req, res) => {
    await withTransaction(async (client) => {
      const { rows } = await client.query('SELECT * FROM enrollments WHERE id = $1 FOR UPDATE', [req.params.id]);
      const e = rows[0];
      if (!e) throw notFound('Enrollment not found.');
      if (req.body.agreedPrice !== undefined) {
        if (req.user.role !== ROLES.ADMIN) throw badRequest('Only an Admin can change the agreed course fee.');
        const paid = await client.query(
          "SELECT COALESCE(SUM(amount), 0) AS paid FROM payments WHERE enrollment_id = $1 AND status IN ('SUCCESS', 'PENDING')",
          [e.id]
        );
        if (Number(req.body.agreedPrice) < paid.rows[0].paid) {
          throw badRequest(`Agreed price cannot be lower than the amount already paid or in progress (Rs. ${paid.rows[0].paid}).`);
        }
      }
      if (req.body.status === 'COMPLETED' && e.status !== 'COMPLETED') {
        const open = await client.query("SELECT COUNT(*)::int AS n FROM bookings WHERE enrollment_id = $1 AND status = 'SCHEDULED'", [e.id]);
        if (open.rows[0].n > 0) throw conflict(`Cancel or complete the ${open.rows[0].n} scheduled lesson(s) before closing this enrollment.`);
      }
      await client.query(
        'UPDATE enrollments SET status = COALESCE($1, status), agreed_price = COALESCE($2, agreed_price), updated_at = NOW() WHERE id = $3',
        [req.body.status ?? null, req.body.agreedPrice ?? null, e.id]
      );
      await refreshEnrollmentPaymentStatus(client, e.id);
    });
    const { rows } = await query(`${SELECT} WHERE e.id = $1`, [req.params.id]);
    res.json({ success: true, data: shape(rows[0]) });
  })
);

module.exports = router;
