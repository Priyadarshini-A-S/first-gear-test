// middleware/errorMiddleware.js
// Centralized Express error handling so every error returns clean, safe JSON
// instead of leaking raw stack traces or database credentials.

/**
 * Handles requests to routes that do not exist.
 */
function notFoundHandler(req, res, next) {
  const err = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  err.statusCode = 404;
  next(err);
}

/**
 * Centralized error-handling middleware (Express recognizes it by 4 parameters).
 */
function errorHandler(err, req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';

  // Map common PostgreSQL error codes to user-friendly HTTP responses
  if (err.code === '23505') {
    statusCode = 409;
    message = 'A record with this unique value already exists.';
  } else if (err.code === '23503') {
    statusCode = 400;
    message = 'Referenced record does not exist or cannot be removed while in use.';
  } else if (err.code === '23514') {
    statusCode = 400;
    message = 'Input value violates a database validation rule.';
  } else if (err.code === '22P02') {
    statusCode = 400;
    message = 'Invalid input format (for example, malformed UUID or number).';
  }

  // Hide unexpected internal error details in production
  if (statusCode === 500 && process.env.NODE_ENV === 'production') {
    message = 'Internal server error';
  }

  if (process.env.NODE_ENV !== 'production') {
    console.error(`[ERROR] ${statusCode} ${req.method} ${req.originalUrl}:`, err.message);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(process.env.NODE_ENV === 'development' && statusCode === 500
      ? { stack: err.stack }
      : {}),
  });
}

module.exports = {
  notFoundHandler,
  errorHandler,
};
