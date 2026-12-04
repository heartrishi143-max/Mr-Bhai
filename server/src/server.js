'use strict';

const http = require('http');
const app = require('./app');
const env = require('./config/env');
const db = require('./config/db');
const { initSockets } = require('./sockets');

async function start() {
  // Verify DB connectivity (non-fatal in dev, fatal in production).
  try {
    await db.ping();
    // eslint-disable-next-line no-console
    console.log(`[db] connected to MySQL ${env.DB_NAME}@${env.DB_HOST}:${env.DB_PORT}`);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[db] MySQL connection failed:', err.message);
    if (env.isProduction()) process.exit(1);
  }

  const server = http.createServer(app);
  initSockets(server);

  server.listen(env.PORT, () => {
    // eslint-disable-next-line no-console
    console.log(`${env.APP_NAME} API listening on http://localhost:${env.PORT}`);
  });

  // graceful shutdown
  const shutdown = async (signal) => {
    // eslint-disable-next-line no-console
    console.log(`\n${signal} received, shutting down...`);
    server.close(async () => {
      try { await db.close(); } catch (_) { /* ignore */ }
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 5000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start();

module.exports = app;
