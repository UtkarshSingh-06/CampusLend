import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import mongoose from 'mongoose';
import { createApiLimiter } from './middleware/rateLimit.js';
import { requestId } from './middleware/requestId.js';
import authRoutes from './routes/authRoutes.js';
import uploadRoutes from './routes/uploadRoutes.js';
import itemRoutes from './routes/itemRoutes.js';
import { UPLOAD_DIR, ensureUploadDir } from './config/uploads.js';
import loanRoutes from './routes/loanRoutes.js';
import reviewRoutes from './routes/reviewRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import featureRoutes from './routes/featureRoutes.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { AppError } from './utils/errors.js';
import { pingDB } from './config/db.js';
import { logger } from './utils/logger.js';
import { storageStatus } from './services/storageService.js';
import paymentRoutes from './routes/paymentRoutes.js';
import { paymentGatewayStatus } from './services/paymentGateway.js';
import { handleStripeWebhook } from './services/paymentService.js';

export function createApp() {
  const app = express();

  ensureUploadDir();
  app.use(requestId);
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.use(
    cors({
      origin: process.env.CLIENT_URL || 'http://localhost:5173',
      credentials: true,
    }),
  );
  app.post(
    '/api/payments/webhook',
    express.raw({ type: 'application/json' }),
    async (req, res, next) => {
      try {
        const result = await handleStripeWebhook(req.body, req.headers['stripe-signature']);
        res.json({ success: true, data: result });
      } catch (err) {
        next(err);
      }
    },
  );
  app.use(express.json({ limit: '1mb' }));
  app.use((req, res, next) => {
    const started = Date.now();
    res.on('finish', () => {
      logger.info('http_request', {
        requestId: req.requestId,
        method: req.method,
        path: req.originalUrl,
        status: res.statusCode,
        ms: Date.now() - started,
      });
    });
    next();
  });

  app.use('/api', createApiLimiter());

  app.get('/api/health', async (req, res) => {
    try {
      const db = mongoose.connection.readyState === 1 ? await pingDB() : false;
      const status = db ? 'ok' : 'degraded';
      res.status(db ? 200 : 503).json({
        success: db,
        data: {
          status,
          db,
          storage: storageStatus(),
          email: process.env.EMAIL_PROVIDER || 'console',
          payments: paymentGatewayStatus(),
          requestId: req.requestId,
        },
      });
    } catch {
      res.status(503).json({
        success: false,
        message: 'Health check failed',
        data: { status: 'degraded', requestId: req.requestId },
      });
    }
  });

  app.use('/uploads', express.static(UPLOAD_DIR));

  app.use('/api/auth', authRoutes);
  app.use('/api/uploads', uploadRoutes);
  app.use('/api/items', itemRoutes);
  app.use('/api/loans', loanRoutes);
  app.use('/api/reviews', reviewRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/payments', paymentRoutes);
  app.use('/api', featureRoutes);

  app.use(notFoundHandler);
  app.use((err, req, res, next) => {
    if (err instanceof AppError) return errorHandler(err, req, res, next);
    if (err.name === 'CastError') {
      return errorHandler(new AppError('Invalid id', 404), req, res, next);
    }
    return errorHandler(err, req, res, next);
  });

  return app;
}
