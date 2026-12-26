import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { forbidden, unauthorized } from '../utils/errors.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { hasRole, isActiveAccount } from '../authz/policies.js';
import { resolveTenant } from './tenant.js';

async function loadUserFromBearer(req) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    throw unauthorized('Missing or invalid authorization header');
  }
  const token = header.slice(7);
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw unauthorized('Invalid or expired token');
  }
  const user = await User.findById(payload.sub);
  if (!user) throw unauthorized('User not found');
  return user;
}

export const requireAuth = asyncHandler(async (req, res, next) => {
  const user = await loadUserFromBearer(req);
  if (!isActiveAccount(user)) {
    throw forbidden('Account is not active');
  }
  req.user = user;
  return resolveTenant(req, res, next);
});

export const requireVerified = (req, _res, next) => {
  if (!req.user?.emailVerified) {
    return next(forbidden('Verify your email to continue'));
  }
  next();
};

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!hasRole(req.user, roles)) {
      return next(forbidden('Insufficient permissions'));
    }
    next();
  };
}
