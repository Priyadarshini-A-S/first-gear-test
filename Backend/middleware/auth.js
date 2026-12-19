// middleware/auth.js
// JWT authentication + role-based authorization.
//
// The token only carries the user id and a token_version. On every request the
// user is re-loaded from PostgreSQL so that deactivation, role changes and
// password changes take effect immediately (no stale privileges in old tokens).

const jwt = require('jsonwebtoken');
const { query } = require('../config/db');
const { unauthorized, forbidden } = require('../lib/http');

const ROLES = Object.freeze({
  ADMIN: 'ADMIN',
  STAFF: 'STAFF',
  INSTRUCTOR: 'INSTRUCTOR',
  LEARNER: 'LEARNER',
});

function jwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32 || /replace_with/i.test(secret)) {
    const err = new Error('JWT_SECRET is missing or too weak. Set a random value of at least 32 characters in Backend/.env.');
    err.statusCode = 500;
    throw err;
  }
  return secret;
}

function signToken(user) {
  return jwt.sign({ sub: user.id, tv: user.token_version ?? 0 }, jwtSecret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
    issuer: 'firstgear-backend',
    audience: 'firstgear-app',
  });
}

async function loadSessionUser(userId) {
  const { rows } = await query(
    `SELECT u.id, u.name, u.email, u.phone, u.role, u.is_active, u.token_version,
            u.walkthrough_state, l.id AS learner_id, i.id AS instructor_id
       FROM users u
       LEFT JOIN learners l ON l.user_id = u.id
       LEFT JOIN instructors i ON i.user_id = u.id
      WHERE u.id = $1`,
    [userId]
  );
  return rows[0] || null;
}

function publicUser(u) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    learnerId: u.learner_id || null,
    instructorId: u.instructor_id || null,
  };
}

/** Requires a valid bearer token; attaches req.user. */
async function authenticate(req, _res, next) {
  try {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) throw unauthorized();

    let payload;
    try {
      payload = jwt.verify(token, jwtSecret(), { issuer: 'firstgear-backend', audience: 'firstgear-app' });
    } catch (e) {
      if (e.statusCode) throw e;
      throw unauthorized(e.name === 'TokenExpiredError' ? 'Your session has expired. Please sign in again.' : 'Invalid session token.');
    }

    const user = await loadSessionUser(payload.sub);
    if (!user || user.token_version !== payload.tv) throw unauthorized('Your session is no longer valid. Please sign in again.');
    if (!user.is_active) throw unauthorized('This account has been deactivated. Contact the driving school office.');

    req.user = {
      ...publicUser(user),
      tokenVersion: user.token_version,
    };
    next();
  } catch (err) {
    next(err);
  }
}

/** Allows only the listed roles. */
function authorize(...roles) {
  return (req, _res, next) => {
    if (!req.user) return next(unauthorized());
    if (!roles.includes(req.user.role)) return next(forbidden());
    return next();
  };
}

const isOffice = (user) => user && (user.role === ROLES.ADMIN || user.role === ROLES.STAFF);

module.exports = { ROLES, authenticate, authorize, signToken, loadSessionUser, publicUser, isOffice };
