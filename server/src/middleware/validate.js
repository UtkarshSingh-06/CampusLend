import { validationResult } from 'express-validator';
import { unprocessable } from '../utils/errors.js';

export function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const err = unprocessable('Validation failed');
    err.errors = errors.array();
    return next(err);
  }
  next();
}