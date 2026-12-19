// routes/learners.js
//
// GET   /api/learners                        office: all learners; instructor: assigned learners only
// GET   /api/learners/me                     learner: own profile (incl. licence status)
// GET   /api/learners/:id                    detail (office; assigned instructor; the learner)
// POST  /api/learners                        create account + profile (+ optional enrollment) (office)
// PATCH /api/learners/:id                    update profile (office)
// PATCH /api/learners/:id/licence-status     NOT_APPLIED | APPLIED | APPROVED | REJECTED (office)
// PATCH /api/learners/:id/primary-instructor assign / clear primary instructor (office)

const express = require('express');
const { body, param, query: q } = require('express-validator');
const { query, withTransaction } = require('../config/db');
const { asyncHandler, validate, pagination, paged, sortClause, badRequest, notFound, money } = require('../lib/http');
const { authenticate, authorize, ROLES, isOffice } = require('../middleware/auth');
const accounts = require('../services/accounts');

const router = express.Router();
router.use(authenticate);

const LICENCE_STATUSES = ['NOT_APPLIED', 'APPLIED', 'APPROVED', 'REJECTED'];

const LEARNER_SELECT = `
  SELECT l.id, l.user_id, l.dob, l.address, l.guardian_name, l.guardian_phone,
         l.licence_status, l.licence_status_updated_at, l.primary_instructor_id, l.created_at,
         u.name, u.email, u.phone, u.is_active,
         piu.name AS primary_instructor_name,
         (SELECT COUNT(*) FROM bookings b WHERE b.learner_id = l.id AND b.status = 'COMPLETED')::int AS completed_lessons,
         (SELECT COUNT(*) FROM bookings b WHERE b.learner_id = l.id AND b.status = 'SCHEDULED' AND b.end_at >= LOCALTIMESTAMP)::int AS upcoming_lessons,
         (SELECT MIN(b.start_at) FROM bookings b WHERE b.learner_id = l.id AND b.status = 'SCHEDULED' AND b.start_at >= LOCALTIMESTAMP) AS next_lesson_at,
         en.course_names, en.total_lessons, en.enrollment_status,
         fin.agreed_total, fin.paid_total
    FROM learners l
    JOIN users u ON u.id = l.user_id
    LEFT JOIN instructors pi ON pi.id = l.primary_instructor_id
    LEFT JOIN users piu ON piu.id = pi.user_id
    LEFT JOIN LATERAL (
      SELECT string_agg(c.name, ', ' ORDER BY e.enrolled_at DESC) AS course_names,
             SUM(e.total_lessons)::int AS total_lessons,
             (ARRAY_AGG(e.status ORDER BY e.enrolled_at DESC))[1] AS enrollment_status
        FROM enrollments e JOIN courses c ON c.id = e.course_id WHERE e.learner_id = l.id
    ) en ON TRUE
    LEFT JOIN LATERAL (
      SELECT SUM(e.agreed_price) AS agreed_total,
             (SELECT COALESCE(SUM(p.amount), 0) FROM payments p WHERE p.learner_id = l.id AND p.status = 'SUCCESS') AS paid_total
        FROM enrollments e WHERE e.learner_id = l.id
    ) fin ON TRUE`;

function shape(r, viewer) {
  const base = {
    id: r.id,
    userId: r.user_id,
    name: r.name,
    email: r.email,
    phone: r.phone,
    isActive: r.is_active,
    licenceStatus: r.licence_status,
    licenceStatusUpdatedAt: r.licence_status_updated_at,
    primaryInstructorId: r.primary_instructor_id,
    primaryInstructorName: r.primary_instructor_name,
    courseNames: r.course_names,
    enrollmentStatus: r.enrollment_status,
    totalLessons: r.total_lessons || 0,
    completedLessons: r.completed_lessons,
    upcomingLessons: r.upcoming_lessons,
    nextLessonAt: r.next_lesson_at,
    createdAt: r.created_at,
  };
  if (viewer.role === ROLES.INSTRUCTOR) {
    delete base.email;
    return base; // instructors do not see addresses, guardians or finances
  }
  return {
    ...base,
    dob: r.dob,
    address: r.address,
    guardianName: r.guardian_name,
    guardianPhone: r.guardian_phone,
    ...(isOffice(viewer) || viewer.role === ROLES.LEARNER
      ? {
          agreedTotal: r.agreed_total || 0,
          paidTotal: r.paid_total || 0,
          balance: money(Math.max(0, (r.agreed_total || 0) - (r.paid_total || 0))),
        }
      : {}),
  };
}

const INSTRUCTOR_SCOPE = `(l.primary_instructor_id = $X OR EXISTS (
  SELECT 1 FROM bookings b WHERE b.learner_id = l.id AND b.instructor_id = $X))`;

router.get(
  '/',
  authorize(ROLES.ADMIN, ROLES.STAFF, ROLES.INSTRUCTOR),
  q('licenceStatus').optional().isIn(LICENCE_STATUSES),
  q('status').optional().isIn(['active', 'inactive']),
  q('primaryInstructorId').optional().isUUID(),
  validate,
  asyncHandler(async (req, res) => {
    const where = [];
    const params = [];
    if (req.user.role === ROLES.INSTRUCTOR) {
      params.push(req.user.instructorId);
      where.push(INSTRUCTOR_SCOPE.replace(/\$X/g, `$${params.length}`));
    }
    if (req.query.licenceStatus) {
      params.push(req.query.licenceStatus);
      where.push(`l.licence_status = $${params.length}`);
    }
    if (req.query.status) where.push(req.query.status === 'active' ? 'u.is_active' : 'NOT u.is_active');
    if (req.query.primaryInstructorId && isOffice(req.user)) {
      params.push(req.query.primaryInstructorId);
      where.push(`l.primary_instructor_id = $${params.length}`);
    }
    if (req.query.unassigned === 'true' && isOffice(req.user)) where.push('l.primary_instructor_id IS NULL');
    if (req.query.search) {
      params.push(`%${String(req.query.search).slice(0, 100)}%`);
      where.push(`(u.name ILIKE $${params.length} OR u.email ILIKE $${params.length} OR u.phone ILIKE $${params.length})`);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const pg = pagination(req, { defaultSize: 25, maxSize: 500 });
    const order = sortClause(req, { name: 'u.name', createdAt: 'l.created_at', licenceStatus: 'l.licence_status' }, 'u.name ASC');
    const [list, count] = await Promise.all([
      query(`${LEARNER_SELECT} ${whereSql} ORDER BY ${order}, l.id LIMIT ${pg.limit} OFFSET ${pg.offset}`, params),
      query(`SELECT COUNT(*)::int AS total FROM learners l JOIN users u ON u.id = l.user_id ${whereSql}`, params),
    ]);
    res.json({ success: true, ...paged(list.rows.map((r) => shape(r, req.user)), count.rows[0].total, pg) });
  })
);

async function enrollmentsFor(learnerId) {
  const { rows } = await query(
    `SELECT e.id, e.course_id, c.name AS course_name, c.vehicle_type, c.lesson_duration, e.enrolled_at,
            e.total_lessons, e.completed_lessons, e.agreed_price, e.status, e.payment_status,
            COALESCE(SUM(p.amount) FILTER (WHERE p.status = 'SUCCESS'), 0) AS paid,
            (SELECT COUNT(*) FROM bookings b WHERE b.enrollment_id = e.id AND b.status = 'SCHEDULED')::int AS scheduled_lessons
       FROM enrollments e JOIN courses c ON c.id = e.course_id
       LEFT JOIN payments p ON p.enrollment_id = e.id
      WHERE e.learner_id = $1
      GROUP BY e.id, c.id ORDER BY e.enrolled_at DESC`,
    [learnerId]
  );
  return rows.map((r) => ({
    id: r.id,
    courseId: r.course_id,
    courseName: r.course_name,
    vehicleType: r.vehicle_type,
    lessonDuration: r.lesson_duration,
    enrolledAt: r.enrolled_at,
    totalLessons: r.total_lessons,
    completedLessons: r.completed_lessons,
    scheduledLessons: r.scheduled_lessons,
    agreedPrice: r.agreed_price,
    paid: r.paid,
    balance: money(Math.max(0, r.agreed_price - r.paid)),
    status: r.status,
    paymentStatus: r.payment_status,
  }));
}

async function sendLearner(res, learnerId, viewer) {
  const { rows } = await query(`${LEARNER_SELECT} WHERE l.id = $1`, [learnerId]);
  if (!rows[0]) throw notFound('Learner not found.');
  const data = shape(rows[0], viewer);
  const enrollments = await enrollmentsFor(learnerId);
  data.enrollments = viewer.role === ROLES.INSTRUCTOR
    ? enrollments.map(({ agreedPrice, paid, balance, paymentStatus, ...rest }) => rest)
    : enrollments;
  res.json({ success: true, data });
}

router.get(
  '/me',
  authorize(ROLES.LEARNER),
  asyncHandler(async (req, res) => sendLearner(res, req.user.learnerId, req.user))
);

router.get(
  '/:id',
  param('id').isUUID(),
  validate,
  asyncHandler(async (req, res) => {
    const { role } = req.user;
    if (role === ROLES.LEARNER && req.params.id !== req.user.learnerId) throw notFound('Learner not found.');
    if (role === ROLES.INSTRUCTOR) {
      const ok = await query(
        `SELECT 1 FROM learners l WHERE l.id = $1 AND ${INSTRUCTOR_SCOPE.replace(/\$X/g, '$2')}`,
        [req.params.id, req.user.instructorId]
      );
      if (!ok.rowCount) throw notFound('Learner not found.');
    }
    await sendLearner(res, req.params.id, req.user);
  })
);

const profileRules = (optional) => {
  const o = (chain) => (optional ? chain.optional() : chain);
  return [
    o(body('name')).trim().isLength({ min: 2, max: 100 }).withMessage('Name must be 2-100 characters.'),
    o(body('email')).isEmail().withMessage('Enter a valid email address.'),
    o(body('phone')).trim().matches(/^\+?\d[\d\s-]{7,15}$/).withMessage('Enter a valid phone number.'),
    o(body('dob')).isISO8601({ strict: true }).withMessage('Enter a valid date of birth.')
      .custom((v) => {
        const d = new Date(v);
        const age = (Date.now() - d.getTime()) / (365.25 * 24 * 3600 * 1000);
        if (age < 16 || age > 100) throw new Error('Learners must be at least 16 years old.');
        return true;
      }),
    o(body('address')).trim().isLength({ min: 5, max: 300 }).withMessage('Address must be 5-300 characters.'),
    body('guardianName').optional({ values: 'falsy' }).trim().isLength({ max: 100 }),
    body('guardianPhone').optional({ values: 'falsy' }).trim().matches(/^\+?\d[\d\s-]{7,15}$/).withMessage('Enter a valid guardian phone number.'),
  ];
};

router.post(
  '/',
  authorize(ROLES.ADMIN, ROLES.STAFF),
  profileRules(false),
  body('password').optional({ values: 'falsy' }).isLength({ min: 8, max: 128 }).matches(/[A-Za-z]/).matches(/\d/)
    .withMessage('Password must be 8+ characters with a letter and a number.'),
  body('courseId').optional({ values: 'falsy' }).isUUID(),
  body('agreedPrice').optional({ values: 'null' }).isFloat({ min: 0 }),
  body('primaryInstructorId').optional({ values: 'falsy' }).isUUID(),
  validate,
  asyncHandler(async (req, res) => {
    const result = await withTransaction(async (client) => {
      const created = await accounts.createUser(client, { ...req.body, role: ROLES.LEARNER });
      const { rows } = await client.query(
        `INSERT INTO learners (user_id, dob, address, guardian_name, guardian_phone, primary_instructor_id)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
        [created.user.id, req.body.dob, req.body.address.trim(), req.body.guardianName || null,
          req.body.guardianPhone ? accounts.normalizePhone(req.body.guardianPhone) : null, req.body.primaryInstructorId || null]
      );
      const learnerId = rows[0].id;
      if (req.body.courseId) {
        const course = await client.query('SELECT id, price, total_lessons FROM courses WHERE id = $1', [req.body.courseId]);
        if (!course.rows[0]) throw badRequest('Selected course does not exist.');
        await client.query(
          `INSERT INTO enrollments (learner_id, course_id, total_lessons, agreed_price, status, payment_status)
           VALUES ($1, $2, $3, $4, 'ACTIVE', 'UNPAID')`,
          [learnerId, course.rows[0].id, course.rows[0].total_lessons, req.body.agreedPrice ?? course.rows[0].price]
        );
      }
      return { learnerId, temporaryPassword: created.temporaryPassword };
    });
    const { rows } = await query(`${LEARNER_SELECT} WHERE l.id = $1`, [result.learnerId]);
    res.status(201).json({
      success: true,
      message: 'Learner registered.',
      data: { ...shape(rows[0], req.user), temporaryPassword: result.temporaryPassword },
    });
  })
);

router.patch(
  '/:id',
  authorize(ROLES.ADMIN, ROLES.STAFF),
  param('id').isUUID(),
  profileRules(true),
  body('isActive').optional().isBoolean(),
  validate,
  asyncHandler(async (req, res) => {
    await withTransaction(async (client) => {
      const { rows } = await client.query(
        'SELECT l.*, u.email, u.phone, u.name FROM learners l JOIN users u ON u.id = l.user_id WHERE l.id = $1 FOR UPDATE OF l',
        [req.params.id]
      );
      const cur = rows[0];
      if (!cur) throw notFound('Learner not found.');
      const email = (req.body.email || cur.email).toLowerCase();
      const phone = req.body.phone ? accounts.normalizePhone(req.body.phone) : cur.phone;
      await accounts.assertUnique(client, { email, phone, excludeUserId: cur.user_id });
      const deactivate = req.body.isActive === false;
      await client.query(
        `UPDATE users SET name = $1, email = $2, phone = $3,
                is_active = COALESCE($4, is_active),
                token_version = token_version + $5, updated_at = NOW()
          WHERE id = $6`,
        [req.body.name?.trim() || cur.name, email, phone, req.body.isActive ?? null, deactivate ? 1 : 0, cur.user_id]
      );
      await client.query(
        `UPDATE learners SET dob = COALESCE($1, dob), address = COALESCE($2, address),
                guardian_name = CASE WHEN $3::boolean THEN $4 ELSE guardian_name END,
                guardian_phone = CASE WHEN $5::boolean THEN $6 ELSE guardian_phone END,
                updated_at = NOW()
          WHERE id = $7`,
        [req.body.dob || null, req.body.address?.trim() || null,
          req.body.guardianName !== undefined, req.body.guardianName || null,
          req.body.guardianPhone !== undefined, req.body.guardianPhone ? accounts.normalizePhone(req.body.guardianPhone) : null,
          cur.id]
      );
    });
    await sendLearner(res, req.params.id, req.user);
  })
);

router.patch(
  '/:id/licence-status',
  authorize(ROLES.ADMIN, ROLES.STAFF),
  param('id').isUUID(),
  body('licenceStatus').isIn(LICENCE_STATUSES).withMessage(`Status must be one of ${LICENCE_STATUSES.join(', ')}.`),
  validate,
  asyncHandler(async (req, res) => {
    const r = await query(
      `UPDATE learners SET licence_status = $1, licence_status_updated_at = NOW(), updated_at = NOW()
        WHERE id = $2 RETURNING id`,
      [req.body.licenceStatus, req.params.id]
    );
    if (!r.rowCount) throw notFound('Learner not found.');
    await sendLearner(res, req.params.id, req.user);
  })
);

router.patch(
  '/:id/primary-instructor',
  authorize(ROLES.ADMIN, ROLES.STAFF),
  param('id').isUUID(),
  body('instructorId').optional({ values: 'null' }).isUUID(),
  validate,
  asyncHandler(async (req, res) => {
    if (req.body.instructorId) {
      const ok = await query(
        "SELECT 1 FROM instructors i JOIN users u ON u.id = i.user_id WHERE i.id = $1 AND u.is_active",
        [req.body.instructorId]
      );
      if (!ok.rowCount) throw badRequest('Instructor not found or inactive.');
    }
    const r = await query(
      'UPDATE learners SET primary_instructor_id = $1, updated_at = NOW() WHERE id = $2 RETURNING id',
      [req.body.instructorId || null, req.params.id]
    );
    if (!r.rowCount) throw notFound('Learner not found.');
    await sendLearner(res, req.params.id, req.user);
  })
);

module.exports = router;
module.exports.LICENCE_STATUSES = LICENCE_STATUSES;
