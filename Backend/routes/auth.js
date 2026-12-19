// routes/auth.js
// POST /api/auth/login              email + password -> JWT
// GET  /api/auth/setup-status       whether an Admin account exists yet
// POST /api/auth/bootstrap-admin    creates the FIRST admin only (no admin exists)
// GET  /api/auth/me                 current user
// PATCH /api/auth/me                update own name/email/phone
// POST /api/auth/change-password    change own password (invalidates other sessions)
// POST /api/auth/logout             invalidates all of this user's tokens

const express = require('express');
const bcrypt = require('bcryptjs');
const { body } = require('express-validator');
const { query, withTransaction } = require('../config/db');
const { asyncHandler, validate, unauthorized, conflict, forbidden, badRequest } = require('../lib/http');
const { authenticate, signToken, loadSessionUser, publicUser } = require('../middleware/auth');
const { loginLimiter } = require('../middleware/rateLimit');

const router = express.Router();

// Used for unknown emails so response time does not reveal whether an account exists.
const DUMMY_HASH = bcrypt.hashSync('firstgear-timing-equaliser', 10);

const PASSWORD_RULE = body('password')
  .isString()
  .isLength({ min: 8, max: 128 })
  .withMessage('Password must be 8-128 characters.')
  .matches(/[A-Za-z]/)
  .withMessage('Password must contain a letter.')
  .matches(/\d/)
  .withMessage('Password must contain a number.');

router.post(
  '/login',
  loginLimiter,
  body('email').isEmail().withMessage('Enter a valid email address.').normalizeEmail({ gmail_remove_dots: false }),
  body('password').isString().notEmpty().withMessage('Password is required.'),
  validate,
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      'SELECT id, password_hash, is_active, token_version FROM users WHERE LOWER(email) = LOWER($1)',
      [req.body.email]
    );
    const account = rows[0];
    // Always run bcrypt to keep timing similar for unknown emails.
    const hash = account?.password_hash || DUMMY_HASH;
    const ok = await bcrypt.compare(req.body.password, hash).catch(() => false);
    if (!account || !ok) throw unauthorized('Invalid email or password.');
    if (!account.is_active) throw unauthorized('This account has been deactivated. Contact the driving school office.');

    await query('UPDATE users SET last_login_at = NOW() WHERE id = $1', [account.id]);
    const user = await loadSessionUser(account.id);
    res.json({ success: true, data: { token: signToken(user), user: publicUser(user) } });
  })
);

router.get(
  '/setup-status',
  asyncHandler(async (_req, res) => {
    const { rows } = await query("SELECT EXISTS (SELECT 1 FROM users WHERE role = 'ADMIN') AS has_admin");
    res.json({ success: true, data: { hasAdminAccount: rows[0].has_admin } });
  })
);

router.post(
  '/bootstrap-admin',
  body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Name must be 2-100 characters.'),
  body('email').isEmail().withMessage('Enter a valid email address.').normalizeEmail({ gmail_remove_dots: false }),
  body('phone').trim().matches(/^\+?\d[\d\s-]{7,15}$/).withMessage('Enter a valid phone number.'),
  PASSWORD_RULE,
  validate,
  asyncHandler(async (req, res) => {
    const user = await withTransaction(async (client) => {
      // Lock so two simultaneous bootstrap attempts cannot both succeed.
      await client.query('SELECT pg_advisory_xact_lock(727002)');
      const existing = await client.query("SELECT 1 FROM users WHERE role = 'ADMIN' LIMIT 1");
      if (existing.rowCount) {
        throw forbidden('An Admin account already exists. New admins must be created by an existing Admin under Settings > Users.');
      }
      const hash = await bcrypt.hash(req.body.password, 12);
      const { rows } = await client.query(
        `INSERT INTO users (name, email, password_hash, role, phone)
         VALUES ($1, $2, $3, 'ADMIN', $4) RETURNING id`,
        [req.body.name.trim(), req.body.email, hash, req.body.phone.replace(/[\s-]/g, '')]
      );
      return rows[0];
    });
    const sessionUser = await loadSessionUser(user.id);
    res.status(201).json({ success: true, data: { token: signToken(sessionUser), user: publicUser(sessionUser) } });
  })
);

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    res.json({ success: true, data: req.user });
  })
);

router.patch(
  '/me',
  authenticate,
  body('name').optional().trim().isLength({ min: 2, max: 100 }).withMessage('Name must be 2-100 characters.'),
  body('email').optional().isEmail().withMessage('Enter a valid email address.').normalizeEmail({ gmail_remove_dots: false }),
  body('phone').optional().trim().matches(/^\+?\d[\d\s-]{7,15}$/).withMessage('Enter a valid phone number.'),
  validate,
  asyncHandler(async (req, res) => {
    const { name, email, phone } = req.body;
    if (email) {
      const dup = await query('SELECT 1 FROM users WHERE LOWER(email) = LOWER($1) AND id <> $2', [email, req.user.id]);
      if (dup.rowCount) throw conflict('Another account already uses this email address.');
    }
    await query(
      `UPDATE users SET name = COALESCE($1, name), email = COALESCE($2, email),
              phone = COALESCE($3, phone), updated_at = NOW()
        WHERE id = $4`,
      [name?.trim() || null, email || null, phone ? phone.replace(/[\s-]/g, '') : null, req.user.id]
    );
    const user = await loadSessionUser(req.user.id);
    res.json({ success: true, data: publicUser(user) });
  })
);

router.post(
  '/change-password',
  authenticate,
  body('currentPassword').isString().notEmpty().withMessage('Current password is required.'),
  body('newPassword')
    .isString()
    .isLength({ min: 8, max: 128 })
    .withMessage('New password must be 8-128 characters.')
    .matches(/[A-Za-z]/)
    .withMessage('New password must contain a letter.')
    .matches(/\d/)
    .withMessage('New password must contain a number.'),
  validate,
  asyncHandler(async (req, res) => {
    const { rows } = await query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
    const ok = await bcrypt.compare(req.body.currentPassword, rows[0].password_hash).catch(() => false);
    if (!ok) throw badRequest('Current password is incorrect.');
    if (req.body.currentPassword === req.body.newPassword) throw badRequest('New password must differ from the current password.');
    const hash = await bcrypt.hash(req.body.newPassword, 12);
    const updated = await query(
      `UPDATE users SET password_hash = $1, token_version = token_version + 1, updated_at = NOW()
        WHERE id = $2 RETURNING token_version`,
      [hash, req.user.id]
    );
    const user = await loadSessionUser(req.user.id);
    user.token_version = updated.rows[0].token_version;
    res.json({ success: true, message: 'Password updated.', data: { token: signToken(user) } });
  })
);

router.post(
  '/logout',
  authenticate,
  asyncHandler(async (req, res) => {
    await query('UPDATE users SET token_version = token_version + 1 WHERE id = $1', [req.user.id]);
    res.json({ success: true, message: 'Signed out.' });
  })
);

module.exports = router;
module.exports.PASSWORD_RULE = PASSWORD_RULE;
