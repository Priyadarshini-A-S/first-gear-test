// app.js
// Configures the Express application (middleware + routes).
// Keeping app.js separate from server.js makes testing easier later.

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const { testDbConnection } = require('./config/db');
const { notFoundHandler, errorHandler } = require('./middleware/errorMiddleware');

const app = express();

// 1. Security HTTP headers
app.use(helmet());

// 2. Cross-Origin Resource Sharing (allows the separate frontend SPA to call this API)
const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((origin) => origin.trim())
  : ['http://localhost:5173'];

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);

// 3. Request logging in terminal during development
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// 4. Parse incoming JSON request bodies
app.use(express.json());

// 5. Health-check route (reports both API status and live PostgreSQL status)
app.get('/api/health', async (_req, res) => {
  const dbStatus = await testDbConnection();

  const httpStatus = dbStatus.ok ? 200 : 503;

  res.status(httpStatus).json({
    success: dbStatus.ok,
    service: 'firstgear-backend',
    status: dbStatus.ok ? 'healthy' : 'degraded',
    environment: process.env.NODE_ENV || 'development',
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    database: dbStatus.ok
      ? {
          status: 'connected',
          name: dbStatus.database,
          serverTime: dbStatus.serverTime,
        }
      : {
          status: 'disconnected',
          error: dbStatus.error,
        },
  });
});

// Business routes (auth, learners, bookings, payments, dashboards, analytics)
// will be mounted here in Phases 4–9.

// 6. Catch unknown routes and centralize error responses
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
