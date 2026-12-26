import { AppError } from '../utils/errors.js';

export function notFoundHandler(req, res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
}

export function errorHandler(err, req, res, _next) {
  if (err?.code === 11000) {
    err = new AppError('Duplicate value', 409);
  }
  const status = err.statusCode || 500;
  const exposeMessage = status < 500 || process.env.NODE_ENV !== 'production';
  const body = {
    success: false,
    message: exposeMessage ? err.message || 'Internal server error' : 'Internal server error',
  };
  if (err.code) body.code = err.code;
  if (process.env.NODE_ENV !== 'production' && status === 500) {
    body.stack = err.stack;
  }
  if (err.errors) body.errors = err.errors;
  res.status(status).json(body);
}