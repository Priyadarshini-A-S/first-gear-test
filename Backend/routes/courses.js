// routes/courses.js
// GET    /api/courses       public catalogue (used by the home page) + enrollment counts for office
// GET    /api/courses/:id
// POST   /api/courses       admin
// PATCH  /api/courses/:id   admin
// DELETE /api/courses/:id   admin, only when no enrollments/enquiries reference it

const express = require('express');
const { body, param } = require('express-validator');
const { query } = require('../config/db');
const { asyncHandler, validate, notFound, conflict } = require('../lib/http');
const { authenticate, authorize, ROLES } = require('../middleware/auth');

const router = express.Router();

const SELECT = `
  SELECT c.*, (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id)::int AS enrollment_count,
         (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id AND e.status = 'ACTIVE')::int AS active_enrollments
    FROM courses c`;

const shape = (c, includeStats) => ({
  id: c.id,
  name: c.name,
  price: c.price,
  vehicleType: c.vehicle_type,
  totalLessons: c.total_lessons,
  lessonDuration: c.lesson_duration,
  ...(includeStats ? { enrollmentCount: c.enrollment_count, activeEnrollments: c.active_enrollments } : {}),
});

// Optional auth: office users get enrollment statistics.
async function optionalUser(req, _res, next) {
  if (!req.headers.authorization) return next();
  return authenticate(req, _res, (err) => next(err && err.statusCode === 401 ? undefined : err));
}

router.get(
  '/',
  optionalUser,
  asyncHandler(async (req, res) => {
    const { rows } = await query(`${SELECT} ORDER BY c.price, c.name`);
    const stats = req.user && [ROLES.ADMIN, ROLES.STAFF].includes(req.user.role);
    res.json({ success: true, data: rows.map((r) => shape(r, stats)) });
  })
);

router.get(
  '/:id',
  param('id').isUUID(),
  validate,
  asyncHandler(async (req, res) => {
    const { rows } = await query(`${SELECT} WHERE c.id = $1`, [req.params.id]);
    if (!rows[0]) throw notFound('Course not found.');
    res.json({ success: true, data: shape(rows[0], false) });
  })
);

const rules = (optional) => {
  const o = (c) => (optional ? c.optional() : c);
  return [
    o(body('name')).trim().isLength({ min: 2, max: 100 }).withMessage('Name must be 2-100 characters.'),
    o(body('price')).isFloat({ min: 0, max: 1000000 }).withMessage('Price must be a positive amount.'),
    o(body('vehicleType')).isIn(['CAR', 'TWO_WHEELER']).withMessage('Vehicle type must be CAR or TWO_WHEELER.'),
    o(body('totalLessons')).isInt({ min: 1, max: 200 }).withMessage('Total lessons must be 1-200.'),
    o(body('lessonDuration')).isInt({ min: 15, max: 240 }).withMessage('Lesson duration must be 15-240 minutes.'),
  ];
};

router.post(
  '/',
  authenticate,
  authorize(ROLES.ADMIN),
  rules(false),
  validate,
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      `INSERT INTO courses (name, price, vehicle_type, total_lessons, lesson_duration) VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [req.body.name.trim(), req.body.price, req.body.vehicleType, req.body.totalLessons, req.body.lessonDuration]
    );
    res.status(201).json({ success: true, data: shape(rows[0], false) });
  })
);

router.patch(
  '/:id',
  authenticate,
  authorize(ROLES.ADMIN),
  param('id').isUUID(),
  rules(true),
  validate,
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      `UPDATE courses SET name = COALESCE($1, name), price = COALESCE($2, price), vehicle_type = COALESCE($3, vehicle_type),
              total_lessons = COALESCE($4, total_lessons), lesson_duration = COALESCE($5, lesson_duration), updated_at = NOW()
        WHERE id = $6 RETURNING *`,
      [req.body.name?.trim() ?? null, req.body.price ?? null, req.body.vehicleType ?? null, req.body.totalLessons ?? null,
        req.body.lessonDuration ?? null, req.params.id]
    );
    if (!rows[0]) throw notFound('Course not found.');
    res.json({ success: true, data: shape(rows[0], false), message: 'Course updated. Existing enrollments keep their agreed price and lesson count.' });
  })
);

router.delete(
  '/:id',
  authenticate,
  authorize(ROLES.ADMIN),
  param('id').isUUID(),
  validate,
  asyncHandler(async (req, res) => {
    const used = await query(
      'SELECT (SELECT COUNT(*) FROM enrollments WHERE course_id = $1) + (SELECT COUNT(*) FROM enquiries WHERE course_id = $1) AS n',
      [req.params.id]
    );
    if (Number(used.rows[0].n) > 0) throw conflict('This course has enrollments or enquiries and cannot be deleted.');
    const r = await query('DELETE FROM courses WHERE id = $1', [req.params.id]);
    if (!r.rowCount) throw notFound('Course not found.');
    res.json({ success: true, message: 'Course deleted.' });
  })
);

module.exports = router;
