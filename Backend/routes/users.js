// routes/users.js — account administration (Admin only).
//
// GET   /api/users                       list/search users
// POST  /api/users                       create ADMIN or STAFF accounts
//                                        (learners/instructors are created via their own endpoints)
// PATCH /api/users/:id                   update name/email/phone, or role between ADMIN and STAFF
// PATCH /api/users/:id/status            activate / deactivate (signs the user out everywhere)
// POST  /api/users/:id/reset-password    set a new temporary password

const express = require('express');
const bcrypt = require('bcryptjs');
const { body, param, query: q } = require('express-validator');
const { query, withTransaction } = require('../config/db');
const { asyncHandler, validate, pagination, paged, sortClause, badRequest, notFound } = require('../lib/http');
const { authenticate, authorize, ROLES } = require('../middleware/auth');
const accounts = require('../services/accounts');

const router = express.Router();
router.use(authenticate, authorize(ROLES.ADMIN));

const shape = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  phone: u.phone,
  role: u.role,
  isActive: u.is_active,
  createdAt: u.created_at,
  lastLoginAt: u.last_login_at,
});

router.get(
  '/',
  q('role').optional().isIn(Object.values(ROLES)),
  q('status').optional().isIn(['active', 'inactive']),
  validate,
  asyncHandler(async (req, res) => {
    const where = [];
    const params = [];
    if (req.query.role) {
      params.push(req.query.role);
      where.push(`role = $${params.length}`);
    }
    if (req.query.status) where.push(req.query.status === 'active' ? 'is_active' : 'NOT is_active');
    if (req.query.search) {
      params.push(`%${String(req.query.search).slice(0, 100)}%`);
      where.push(`(name ILIKE $${params.length} OR email ILIKE $${params.length} OR phone ILIKE $${params.length})`);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const pg = pagination(req, { defaultSize: 25 });
    const order = sortClause(req, { name: 'name', role: 'role', createdAt: 'created_at' }, 'created_at DESC');
    const [list, count] = await Promise.all([
      query(`SELECT * FROM users ${whereSql} ORDER BY ${order}, id LIMIT ${pg.limit} OFFSET ${pg.offset}`, params),
      query(`SELECT COUNT(*)::int AS total FROM users ${whereSql}`, params),
    ]);
    res.json({ success: true, ...paged(list.rows.map(shape), count.rows[0].total, pg) });
  })
);

router.post(
  '/',
  body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Name must be 2-100 characters.'),
  body('email').isEmail().withMessage('Enter a valid email address.'),
  body('phone').trim().matches(/^\+?\d[\d\s-]{7,15}$/).withMessage('Enter a valid phone number.'),
  body('role').isIn([ROLES.ADMIN, ROLES.STAFF]).withMessage('Use the Learners or Instructors pages to create those accounts.'),
  body('password').optional({ values: 'falsy' }).isLength({ min: 8, max: 128 }).matches(/[A-Za-z]/).matches(/\d/)
    .withMessage('Password must be 8+ characters with a letter and a number.'),
  validate,
  asyncHandler(async (req, res) => {
    const created = await withTransaction((client) => accounts.createUser(client, req.body));
    res.status(201).json({
      success: true,
      data: { ...shape(created.user), temporaryPassword: created.temporaryPassword },
    });
  })
);

router.patch(
  '/:id',
  param('id').isUUID(),
  body('name').optional().trim().isLength({ min: 2, max: 100 }),
  body('email').optional().isEmail(),
  body('phone').optional().trim().matches(/^\+?\d[\d\s-]{7,15}$/),
  body('role').optional().isIn([ROLES.ADMIN, ROLES.STAFF]),
  validate,
  asyncHandler(async (req, res) => {
    const updated = await withTransaction(async (client) => {
      const { rows } = await client.query('SELECT * FROM users WHERE id = $1 FOR UPDATE', [req.params.id]);
      const user = rows[0];
      if (!user) throw notFound('User not found.');
      if (req.body.role && ![ROLES.ADMIN, ROLES.STAFF].includes(user.role)) {
        throw badRequest('Only Admin and Staff accounts can switch roles.');
      }
      if (req.body.role && req.body.role !== ROLES.ADMIN && user.role === ROLES.ADMIN) {
        if (user.id === req.user.id) throw badRequest('You cannot remove your own Admin role.');
        const admins = await client.query("SELECT COUNT(*)::int AS n FROM users WHERE role = 'ADMIN' AND is_active");
        if (admins.rows[0].n <= 1) throw badRequest('At least one active Admin account is required.');
      }
      const email = req.body.email ?? user.email;
      const phone = req.body.phone ? accounts.normalizePhone(req.body.phone) : user.phone;
      await accounts.assertUnique(client, { email, phone, excludeUserId: user.id });
      const roleChanged = req.body.role && req.body.role !== user.role;
      const r = await client.query(
        `UPDATE users SET name = $1, email = $2, phone = $3, role = $4,
                token_version = token_version + $5, updated_at = NOW()
          WHERE id = $6 RETURNING *`,
        [req.body.name?.trim() || user.name, email.toLowerCase(), phone, req.body.role || user.role, roleChanged ? 1 : 0, user.id]
      );
      return r.rows[0];
    });
    res.json({ success: true, data: shape(updated) });
  })
);

router.patch(
  '/:id/status',
  param('id').isUUID(),
  body('isActive').isBoolean(),
  validate,
  asyncHandler(async (req, res) => {
    if (req.params.id === req.user.id && !req.body.isActive) throw badRequest('You cannot deactivate your own account.');
    const updated = await withTransaction(async (client) => {
      const { rows } = await client.query('SELECT * FROM users WHERE id = $1 FOR UPDATE', [req.params.id]);
      if (!rows[0]) throw notFound('User not found.');
      if (rows[0].role === ROLES.ADMIN && !req.body.isActive) {
        const admins = await client.query("SELECT COUNT(*)::int AS n FROM users WHERE role = 'ADMIN' AND is_active");
        if (admins.rows[0].n <= 1) throw badRequest('At least one active Admin account is required.');
      }
      const r = await client.query(
        `UPDATE users SET is_active = $1, token_version = token_version + 1, updated_at = NOW() WHERE id = $2 RETURNING *`,
        [req.body.isActive, req.params.id]
      );
      return r.rows[0];
    });
    res.json({ success: true, data: shape(updated) });
  })
);

router.post(
  '/:id/reset-password',
  param('id').isUUID(),
  body('password').optional({ values: 'falsy' }).isLength({ min: 8, max: 128 }).matches(/[A-Za-z]/).matches(/\d/)
    .withMessage('Password must be 8+ characters with a letter and a number.'),
  validate,
  asyncHandler(async (req, res) => {
    const plain = req.body.password || accounts.temporaryPassword();
    const hash = await bcrypt.hash(plain, 12);
    const r = await query(
      'UPDATE users SET password_hash = $1, token_version = token_version + 1, updated_at = NOW() WHERE id = $2 RETURNING id',
      [hash, req.params.id]
    );
    if (!r.rowCount) throw notFound('User not found.');
    res.json({ success: true, message: 'Password reset. Share the new password with the user securely.', data: { temporaryPassword: req.body.password ? undefined : plain } });
  })
);

module.exports = router;
