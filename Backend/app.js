// app.js
// Configures the Express application (middleware + routes). Kept separate from
// server.js so tests can import the app without opening a port.

const crypto = require('crypto');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

const { testDbConnection } = require('./config/db');
const logger = require('./lib/logger');
const { notFoundHandler, errorHandler } = require('./middleware/errorMiddleware');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', process.env.TRUST_PROXY === 'true' ? 1 : false);

// 1. Request id + structured access log
app.use((req, res, next) => {
  req.id = req.get('x-request-id')?.slice(0, 64) || crypto.randomUUID();
  res.setHeader('X-Request-Id', req.id);
  const started = process.hrtime.bigint();
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - started) / 1e6;
    logger[res.statusCode >= 500 ? 'error' : 'info']('request', {
      requestId: req.id,
      method: req.method,
      path: req.originalUrl.split('?')[0],
      status: res.statusCode,
      ms: Math.round(ms),
      userId: req.user?.id,
      role: req.user?.role,
    });
  });
  next();
});

// 2. Security headers
app.use(helmet());

// 3. CORS for the separate frontend SPA
const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((origin) => origin.trim())
  : ['http://localhost:5173'];
app.use(cors({ origin: allowedOrigins, credentials: true, exposedHeaders: ['Content-Disposition', 'X-Request-Id'] }));

// 4. Body parsing. The Razorpay webhook needs the raw body for signature checks.
app.use('/api/payments/webhooks/razorpay', express.raw({ type: '*/*', limit: '256kb' }));
app.use(express.json({ limit: '1mb' }));

// 5. Health check (API + database)
app.get('/api/health', async (_req, res) => {
  const dbStatus = await testDbConnection();
  res.status(dbStatus.ok ? 200 : 503).json({
    success: dbStatus.ok,
    service: 'firstgear-backend',
    status: dbStatus.ok ? 'healthy' : 'degraded',
    environment: process.env.NODE_ENV || 'development',
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    database: dbStatus.ok
      ? { status: 'connected', name: dbStatus.database, serverTime: dbStatus.serverTime }
      : { status: 'disconnected', error: process.env.NODE_ENV === 'production' ? 'unavailable' : dbStatus.error },
  });
});

// 6. Business routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/me', require('./routes/me'));
app.use('/api/users', require('./routes/users'));
app.use('/api/learners', require('./routes/learners'));
app.use('/api/instructors', require('./routes/instructors'));
app.use('/api/courses', require('./routes/courses'));
app.use('/api/enrollments', require('./routes/enrollments'));
app.use('/api/vehicles', require('./routes/fleet'));
app.use('/api/lessons', require('./routes/lessons'));
app.use('/api/payments', require('./routes/payments'));
app.use('/api/leave', require('./routes/leave'));
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/analytics', require('./routes/analytics'));

// 7. Unknown routes + centralized error responses
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
