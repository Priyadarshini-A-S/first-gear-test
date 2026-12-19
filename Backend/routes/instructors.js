// routes/instructors.js
//
// GET   /api/instructors        office: all instructors (for scheduling & management)
// GET   /api/instructors/me     instructor: own profile
// GET   /api/instructors/:id    office or the instructor themself
// POST  /api/instructors        admin: create account + instructor profile
// PATCH /api/instructors/:id    admin: update profile / status / qualification

const express = require('express');
const { body, param, query: q } = require('express-validator');
const { query, withTransaction } = require('../config/db');
const { asyncHandler, validate, pagination, paged, sortClause, notFound, forbidden } = require('../lib/http');
const { authenticate, authorize, ROLES, isOffice } = require('../middleware/auth');
const accounts = require('../services/accounts');

const router = express.Router();
router.use(authenticate);

const SELECT = `
  SELECT i.id, i.user_id, i.gender, i.qualification, i.status, i.created_at,
         u.name, u.email, u.phone, u.is_active,
         p.experience_years, p.joined_date, p.weekly_working_hours, p.monthly_salary,
         (SELECT COUNT(*) FROM learners l WHERE l.primary_instructor_id = i.id)::int AS primary_learners,
         (SELECT COUNT(DISTINCT b.learner_id) FROM bookings b WHERE b.instructor_id = i.id
            AND b.status NOT IN ('CANCELLED_EARLY', 'CANCELLED_LATE'))::int AS taught_learners,
         (SELECT COUNT(*) FROM bookings b WHERE b.instructor_id = i.id AND b.status = 'SCHEDULED'
            AND b.end_at >= LOCALTIMESTAMP)::int AS upcoming_lessons,
         (SELECT COUNT(*) FROM bookings b WHERE b.instructor_id = i.id AND b.status = 'COMPLETED')::int AS completed_lessons
    FROM instructors i
    JOIN users u ON u.id = i.user_id
    LEFT JOIN instructor_analytics_profile p ON p.instructor_id = i.id`;

function shape(r, viewer) {
  const out = {
    id: r.id,
    userId: r.user_id,
    name: r.name,
    email: r.email,
    phone: r.phone,
    gender: r.gender,
    qualification: r.qualification,
    qualifications: String(r.qualification || '').split(/[\s,]+/).filter(Boolean),
    status: r.status,
    isActive: r.is_active,
    experienceYears: r.experience_years,
    joinedDate: r.joined_date,
    weeklyWorkingHours: r.weekly_working_hours,
    primaryLearners: r.primary_learners,
    taughtLearners: r.taught_learners,
    upcomingLessons: r.upcoming_lessons,
    completedLessons: r.completed_lessons,
    createdAt: r.created_at,
  };
  // Salary is HR data: admin, or the instructor viewing their own record.
  if (viewer.role === ROLES.ADMIN || viewer.instructorId === r.id) out.monthlySalary = r.monthly_salary;
  return out;
}

router.get(
  '/',
  authorize(ROLES.ADMIN, ROLES.STAFF),
  q('status').optional().isIn(['ACTIVE', 'ON_LEAVE']),
  q('qualification').optional().isIn(['LMV', 'MCWG']),
  validate,
  asyncHandler(async (req, res) => {
    const where = [];
    const params = [];
    if (req.query.status) {
      params.push(req.query.status);
      where.push(`i.status = $${params.length}`);
    }
    if (req.query.qualification) {
      params.push(req.query.qualification);
      where.push(`$${params.length} = ANY(string_to_array(replace(i.qualification, ' ', ''), ','))`);
    }
    if (req.query.activeOnly === 'true') where.push('u.is_active');
    if (req.query.search) {
      params.push(`%${String(req.query.search).slice(0, 100)}%`);
      where.push(`(u.name ILIKE $${params.length} OR u.email ILIKE $${params.length} OR u.phone ILIKE $${params.length})`);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const pg = pagination(req, { defaultSize: 100, maxSize: 500 });
    const order = sortClause(req, { name: 'u.name', status: 'i.status' }, 'u.name ASC');
    const [list, count] = await Promise.all([
      query(`${SELECT} ${whereSql} ORDER BY ${order}, i.id LIMIT ${pg.limit} OFFSET ${pg.offset}`, params),
      query(`SELECT COUNT(*)::int AS total FROM instructors i JOIN users u ON u.id = i.user_id ${whereSql}`, params),
    ]);
    res.json({ success: true, ...paged(list.rows.map((r) => shape(r, req.user)), count.rows[0].total, pg) });
  })
);

async function sendOne(res, id, viewer) {
  const { rows } = await query(`${SELECT} WHERE i.id = $1`, [id]);
  if (!rows[0]) throw notFound('Instructor not found.');
  res.json({ success: true, data: shape(rows[0], viewer) });
}

router.get('/me', authorize(ROLES.INSTRUCTOR), asyncHandler((req, res) => sendOne(res, req.user.instructorId, req.user)));

router.get(
  '/:id',
  param('id').isUUID(),
  validate,
  asyncHandler(async (req, res) => {
    if (!isOffice(req.user) && req.user.instructorId !== req.params.id) throw forbidden();
    await sendOne(res, req.params.id, req.user);
  })
);

const qualificationRule = (chain) =>
  chain
    .custom((v) => {
      const list = Array.isArray(v) ? v : String(v).split(/[\s,]+/).filter(Boolean);
      if (!list.length || list.some((x) => !['LMV', 'MCWG'].includes(x))) throw new Error('Qualification must be LMV and/or MCWG.');
      return true;
    });
const normalizeQual = (v) => [...new Set((Array.isArray(v) ? v : String(v).split(/[\s,]+/)).filter(Boolean))].sort().join(',');

router.post(
  '/',
  authorize(ROLES.ADMIN),
  body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Name must be 2-100 characters.'),
  body('email').isEmail().withMessage('Enter a valid email address.'),
  body('phone').trim().matches(/^\+?\d[\d\s-]{7,15}$/).withMessage('Enter a valid phone number.'),
  body('gender').optional({ values: 'falsy' }).isIn(['MALE', 'FEMALE']),
  qualificationRule(body('qualification')),
  body('password').optional({ values: 'falsy' }).isLength({ min: 8, max: 128 }).matches(/[A-Za-z]/).matches(/\d/),
  body('experienceYears').optional({ values: 'null' }).isInt({ min: 0, max: 60 }),
  body('joinedDate').optional({ values: 'falsy' }).isISO8601(),
  body('weeklyWorkingHours').optional({ values: 'null' }).isInt({ min: 1, max: 80 }),
  body('monthlySalary').optional({ values: 'null' }).isFloat({ min: 0 }),
  validate,
  asyncHandler(async (req, res) => {
    const result = await withTransaction(async (client) => {
      const created = await accounts.createUser(client, { ...req.body, role: ROLES.INSTRUCTOR });
      const { rows } = await client.query(
        `INSERT INTO instructors (user_id, gender, qualification, status) VALUES ($1, $2, $3, 'ACTIVE') RETURNING id`,
        [created.user.id, req.body.gender || null, normalizeQual(req.body.qualification)]
      );
      await client.query(
        `INSERT INTO instructor_analytics_profile (instructor_id, monthly_salary, experience_years, employment_status,
                                                   weekly_working_hours, joined_date)
         VALUES ($1, $2, $3, 'ACTIVE', $4, COALESCE($5::date, CURRENT_DATE))`,
        [rows[0].id, req.body.monthlySalary ?? null, req.body.experienceYears ?? null, req.body.weeklyWorkingHours ?? null, req.body.joinedDate || null]
      );
      return { id: rows[0].id, temporaryPassword: created.temporaryPassword };
    });
    const { rows } = await query(`${SELECT} WHERE i.id = $1`, [result.id]);
    res.status(201).json({ success: true, data: { ...shape(rows[0], req.user), temporaryPassword: result.temporaryPassword } });
  })
);

router.patch(
  '/:id',
  authorize(ROLES.ADMIN),
  param('id').isUUID(),
  body('name').optional().trim().isLength({ min: 2, max: 100 }),
  body('email').optional().isEmail(),
  body('phone').optional().trim().matches(/^\+?\d[\d\s-]{7,15}$/),
  body('gender').optional({ values: 'null' }).isIn(['MALE', 'FEMALE']),
  qualificationRule(body('qualification').optional()),
  body('status').optional().isIn(['ACTIVE', 'ON_LEAVE']),
  body('isActive').optional().isBoolean(),
  body('experienceYears').optional({ values: 'null' }).isInt({ min: 0, max: 60 }),
  body('weeklyWorkingHours').optional({ values: 'null' }).isInt({ min: 1, max: 80 }),
  body('monthlySalary').optional({ values: 'null' }).isFloat({ min: 0 }),
  validate,
  asyncHandler(async (req, res) => {
    await withTransaction(async (client) => {
      const { rows } = await client.query(
        'SELECT i.*, u.name, u.email, u.phone FROM instructors i JOIN users u ON u.id = i.user_id WHERE i.id = $1 FOR UPDATE OF i',
        [req.params.id]
      );
      const cur = rows[0];
      if (!cur) throw notFound('Instructor not found.');
      const email = (req.body.email || cur.email).toLowerCase();
      const phone = req.body.phone ? accounts.normalizePhone(req.body.phone) : cur.phone;
      await accounts.assertUnique(client, { email, phone, excludeUserId: cur.user_id });
      await client.query(
        `UPDATE users SET name = $1, email = $2, phone = $3, is_active = COALESCE($4, is_active),
                token_version = token_version + $5, updated_at = NOW() WHERE id = $6`,
        [req.body.name?.trim() || cur.name, email, phone, req.body.isActive ?? null, req.body.isActive === false ? 1 : 0, cur.user_id]
      );
      await client.query(
        `UPDATE instructors SET gender = COALESCE($1, gender), qualification = COALESCE($2, qualification),
                status = COALESCE($3, status), updated_at = NOW() WHERE id = $4`,
        [req.body.gender ?? null, req.body.qualification ? normalizeQual(req.body.qualification) : null, req.body.status ?? null, cur.id]
      );
      await client.query(
        `INSERT INTO instructor_analytics_profile (instructor_id, employment_status, joined_date)
         VALUES ($1, $2, CURRENT_DATE) ON CONFLICT (instructor_id) DO NOTHING`,
        [cur.id, req.body.status || cur.status]
      );
      await client.query(
        `UPDATE instructor_analytics_profile
            SET experience_years = COALESCE($1, experience_years),
                weekly_working_hours = COALESCE($2, weekly_working_hours),
                monthly_salary = COALESCE($3, monthly_salary),
                employment_status = COALESCE($4, employment_status), updated_at = NOW()
          WHERE instructor_id = $5`,
        [req.body.experienceYears ?? null, req.body.weeklyWorkingHours ?? null, req.body.monthlySalary ?? null, req.body.status ?? null, cur.id]
      );
    });
    await sendOne(res, req.params.id, req.user);
  })
);

module.exports = router;
