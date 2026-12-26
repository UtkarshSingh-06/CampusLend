import dotenv from 'dotenv';
dotenv.config();

import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { startJobLoop } from './services/jobService.js';
import { logger } from './utils/logger.js';

const PORT = process.env.PORT || 5001;

async function start() {
  if (!process.env.JWT_SECRET) {
    logger.error('JWT_SECRET is required');
    process.exit(1);
  }
  if (process.env.NODE_ENV === 'production' && !process.env.MONGODB_URI) {
    logger.error('MONGODB_URI is required in production');
    process.exit(1);
  }
  await connectDB(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/campuslend');
  const app = createApp();
  const server = app.listen(PORT, () => {
    logger.info('api_listening', { port: Number(PORT) });
  });
  const jobs = process.env.NODE_ENV === 'test' ? null : startJobLoop();

  const shutdown = async (signal) => {
    logger.info('shutdown', { signal });
    if (jobs) clearInterval(jobs);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start().catch((err) => {
  logger.error('startup_failed', { error: err.message });
  process.exit(1);
});
