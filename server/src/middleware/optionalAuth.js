import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { isActiveAccount } from '../authz/policies.js';
import { resolveTenant } from './tenant.js';

/**
 * Attach req.user when a valid Bearer token is present.
 * Missing or invalid tokens leave the request anonymous.
 */
export const optionalAuth = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return next();
  }

  try {
    const payload = jwt.verify(header.slice(7), process.env.JWT_SECRET);
    const user = await User.findById(payload.sub);
    if (user && isActiveAccount(user)) {
      req.user = user;
      return resolveTenant(req, res, next);
    }
  } catch {
    // Public reads stay available when a stale token is sent.
  }
  next();
});
