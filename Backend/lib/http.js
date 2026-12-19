// lib/http.js
// Shared HTTP helpers: typed errors, async route wrapper, validation, pagination.

const { validationResult } = require('express-validator');

class HttpError extends Error {
  constructor(statusCode, message, details) {
    super(message);
    this.statusCode = statusCode;
    if (details) this.details = details;
  }
}

const badRequest = (msg, details) => new HttpError(400, msg, details);
const unauthorized = (msg = 'Authentication required.') => new HttpError(401, msg);
const forbidden = (msg = 'You do not have permission to perform this action.') => new HttpError(403, msg);
const notFound = (msg = 'Resource not found.') => new HttpError(404, msg);
const conflict = (msg, details) => new HttpError(409, msg, details);

/** Wraps an async handler so rejected promises reach the error middleware. */
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/** Rejects the request with 400 if express-validator found problems. */
function validate(req, _res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();
  const details = result.array().map((e) => ({ field: e.path, message: e.msg }));
  return next(badRequest('Validation failed. Please check the highlighted fields.', details));
}

/** Parses ?page=&pageSize= with sane limits. */
function pagination(req, { defaultSize = 25, maxSize = 200 } = {}) {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const pageSize = Math.min(maxSize, Math.max(1, parseInt(req.query.pageSize, 10) || defaultSize));
  return { page, pageSize, limit: pageSize, offset: (page - 1) * pageSize };
}

function paged(rows, total, { page, pageSize }) {
  return { data: rows, pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) } };
}

/** Picks a whitelisted ORDER BY clause from ?sort=field&order=asc|desc. */
function sortClause(req, allowed, fallback) {
  const key = String(req.query.sort || '');
  const column = allowed[key];
  if (!column) return fallback;
  const dir = String(req.query.order || 'asc').toLowerCase() === 'desc' ? 'DESC' : 'ASC';
  return `${column} ${dir} NULLS LAST`;
}

module.exports = {
  HttpError,
  badRequest,
  unauthorized,
  forbidden,
  notFound,
  conflict,
  asyncHandler,
  validate,
  pagination,
  paged,
  sortClause,
};

/** Rounds a money value to 2 decimal places (avoids float noise like 0.30000000000000004). */
function money(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}
module.exports.money = money;
