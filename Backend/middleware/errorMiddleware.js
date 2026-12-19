// middleware/errorMiddleware.js
// Centralized error handling: every error becomes consistent, safe JSON:
//   { success: false, message, details?, requestId }

const logger = require('../lib/logger');

function notFoundHandler(req, _res, next) {
  const err = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  err.statusCode = 404;
  next(err);
}

const PG_ERRORS = {
  '23505': [409, 'A record with this unique value already exists.'],
  '23503': [400, 'Referenced record does not exist or cannot be removed while in use.'],
  '23514': [400, 'Input value violates a database validation rule.'],
  '23P01': [409, 'This time slot conflicts with an existing lesson.'],
  '22P02': [400, 'Invalid input format (for example, malformed ID or number).'],
  '22007': [400, 'Invalid date or time value.'],
  '22008': [400, 'Date or time value is out of range.'],
};

// Connection-level failures (database down / unreachable).
const CONNECTION_CODES = new Set(['ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT', '57P01', '57P03', '08006', '08001', '3D000', '28P01']);

function errorHandler(err, req, res, _next) {
  let statusCode = err.statusCode || err.status || 500;
  let message = err.message || 'Internal server error';

  if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Request body is not valid JSON.';
  } else if (PG_ERRORS[err.code]) {
    [statusCode, message] = PG_ERRORS[err.code];
  } else if (CONNECTION_CODES.has(err.code) || /connect|Connection terminated/i.test(err.message || '') && !err.statusCode) {
    statusCode = 503;
    message = 'The database is temporarily unavailable. Please try again shortly.';
  }

  const logMeta = {
    requestId: req.id,
    method: req.method,
    path: req.originalUrl,
    status: statusCode,
    error: err.message,
    code: err.code,
    userId: req.user?.id,
  };
  if (statusCode >= 500) logger.error('Request failed', { ...logMeta, stack: err.stack });
  else if (statusCode !== 404) logger.info('Request rejected', logMeta);

  if (statusCode === 500 && process.env.NODE_ENV === 'production') {
    message = 'Internal server error';
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(err.details ? { details: err.details } : {}),
    requestId: req.id,
  });
}

module.exports = { notFoundHandler, errorHandler };
