import rateLimit from 'express-rate-limit';

function skipInTests() {
  return process.env.NODE_ENV === 'test' && process.env.AUTH_RATE_LIMIT_ENABLED !== 'true';
}

export function createApiLimiter() {
  return rateLimit({
    windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
    max: Number(process.env.RATE_LIMIT_MAX) || 1000,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => req.path === '/health' || req.originalUrl?.startsWith('/api/health'),
    message: { success: false, message: 'Too many requests. Try again later.' },
  });
}

export function createAuthLimiter() {
  return rateLimit({
    windowMs: Number(process.env.AUTH_RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
    max: Number(process.env.AUTH_RATE_LIMIT_MAX) || 20,
    standardHeaders: true,
    legacyHeaders: false,
    skip: skipInTests,
    message: { success: false, message: 'Too many authentication attempts. Try again later.' },
  });
}
