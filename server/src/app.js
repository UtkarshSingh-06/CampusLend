import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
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

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLIENT_DIST = path.resolve(__dirname, '../../client/dist');

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  ensureUploadDir();
  app.use(requestId);
  const cspDirectives = helmet.contentSecurityPolicy.getDefaultDirectives();
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      // Google Identity Services opens a popup and needs this policy.
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
      contentSecurityPolicy: {
        directives: {
          ...cspDirectives,
          'script-src': ["'self'", 'https://accounts.google.com'],
          'frame-src': ["'self'", 'https://accounts.google.com'],
          'connect-src': ["'self'", 'https://accounts.google.com'],
          'img-src': ["'self'", 'data:', 'https:'],
          'style-src': ["'self'", 'https:', "'unsafe-inline'"],
        },
      },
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

  if (process.env.NODE_ENV === 'production' && fs.existsSync(CLIENT_DIST)) {
    app.use(express.static(CLIENT_DIST));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) return next();
      res.sendFile(path.join(CLIENT_DIST, 'index.html'));
    });
  }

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
