// server.js
// Application entry point: loads .env, checks PostgreSQL connectivity, and starts HTTP server.

const dotenv = require('dotenv');

// Load environment variables from C:\Backend\.env BEFORE importing app or db
dotenv.config();

const app = require('./app');
const { pool, testDbConnection } = require('./config/db');

const PORT = Number(process.env.PORT) || 5000;

async function startServer() {
  const dbStatus = await testDbConnection();

  if (dbStatus.ok) {
    console.log(
      `[DB] Connected to PostgreSQL database "${dbStatus.database}" (server time: ${dbStatus.serverTime})`
    );
  } else {
    console.warn(
      `[DB] Could not connect to PostgreSQL on startup: ${dbStatus.error}\n` +
        '     Update DATABASE_URL in .env and ensure the database exists. /api/health will report degraded status.'
    );
  }

  const server = app.listen(PORT, () => {
    console.log(`[SERVER] FirstGear backend running on http://localhost:${PORT}`);
    console.log(`[SERVER] Health check: http://localhost:${PORT}/api/health`);
  });

  // Clean shutdown on Ctrl+C or termination signal
  const shutdown = async (signal) => {
    console.log(`\n[SERVER] Received ${signal}. Closing HTTP server and DB pool...`);
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer();
