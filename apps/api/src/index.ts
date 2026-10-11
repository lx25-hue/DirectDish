import http from 'http';
import { env } from './config/env';
import { initSentry } from './config/sentry';
import { createApp } from './app';
import { logger } from './utils/logger';
import { startSessionCleanupCron, stopSessionCleanupCron } from './jobs/sessionCleanup.job';
import { initSocketIO, closeSocketIO } from './realtime/socket';

// Initialize Sentry error reporting
initSentry();

const app = createApp();
const server = http.createServer(app);

// Initialize Socket.IO with Redis adapter, staff auth, and customer namespace
initSocketIO(server).catch((err) => {
  logger.error(`Failed to initialize Socket.IO: ${err.message}`);
});

server.listen(env.PORT, () => {
  logger.info(`🚀 DirectDish API server running on http://localhost:${env.PORT} [${env.NODE_ENV}]`);
  logger.info(`👉 Healthcheck: http://localhost:${env.PORT}/health`);
  logger.info(`👉 Realtime Sockets: ws://localhost:${env.PORT} (staff: /, customer: /customer)`);

  // Start background auto-close job for stale sessions
  startSessionCleanupCron();
});

const handleShutdown = async (signal: string) => {
  logger.info(`Received ${signal}. Shutting down gracefully...`);
  stopSessionCleanupCron();
  await closeSocketIO();
  server.close(() => {
    logger.info('Server closed. Process terminated.');
    process.exit(0);
  });

  setTimeout(() => {
    logger.error('Forcefully terminating process after timeout.');
    process.exit(1);
  }, 10000);
};

process.on('SIGINT', () => handleShutdown('SIGINT'));
process.on('SIGTERM', () => handleShutdown('SIGTERM'));
