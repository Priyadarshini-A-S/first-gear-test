// server.js
// Entry point: loads .env, checks configuration and PostgreSQL, applies pending
// migrations (unless disabled), then starts the HTTP server.

const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '.env') });

const logger = require('./lib/logger');
const app = require('./app');
const { pool, testDbConnection } = require('./config/db');
const { runMigrations } = require('./database/migrate');

const PORT = Number(process.env.PORT) || 5000;

function checkConfig() {
  const problems = [];
  const secret = process.env.JWT_SECRET || '';
  if (secret.length < 32 || /replace_with/i.test(secret)) problems.push('JWT_SECRET must be a random value of at least 32 characters.');
  if (!process.env.DATABASE_URL) problems.push('DATABASE_URL is not set.');
  if (process.env.NODE_ENV === 'production' && String(process.env.PAYMENT_DEV_MODE).toLowerCase() === 'true') {
    logger.warn('PAYMENT_DEV_MODE is ignored in production.');
  }
  return problems;
}

async function startServer() {
  const problems = checkConfig();
  if (problems.length) {
    problems.forEach((p) => logger.error(`Configuration error: ${p}`));
    if (process.env.NODE_ENV === 'production') process.exit(1);
  }

  const dbStatus = await testDbConnection();
  if (dbStatus.ok) {
    logger.info('Connected to PostgreSQL', { database: dbStatus.database });
    const autoMigrate = (process.env.AUTO_MIGRATE ?? (process.env.NODE_ENV === 'production' ? 'false' : 'true')) === 'true';
    if (autoMigrate) {
      try {
        const applied = await runMigrations(pool, { log: (m) => logger.info(m) });
        if (applied.length) logger.info('Applied database migrations', { applied });
      } catch (err) {
        logger.error('Database migration failed; fix the error and restart', { error: err.message });
        process.exit(1);
      }
    } else {
      logger.info('AUTO_MIGRATE is off; run "npm run db:migrate" to apply pending migrations.');
    }
  } else {
    logger.warn('Could not connect to PostgreSQL on startup; /api/health will report degraded status.', { error: dbStatus.error });
  }

  const server = app.listen(PORT, () => {
    logger.info(`FirstGear backend running on http://localhost:${PORT}`, { health: `http://localhost:${PORT}/api/health` });
  });

  const shutdown = (signal) => {
    logger.info(`Received ${signal}; closing HTTP server and DB pool`);
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('unhandledRejection', (reason) => logger.error('Unhandled promise rejection', { error: String(reason?.stack || reason) }));
}

startServer();
