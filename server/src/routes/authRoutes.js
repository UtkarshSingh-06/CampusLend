import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as authController from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';
import { createAuthLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import {
  registerRules,
  loginRules,
  googleLoginRules,
  verifyEmailRules,
  forgotPasswordRules,
  resetPasswordRules,
} from '../validators/authValidators.js';

const router = Router();
const authLimiter = createAuthLimiter();

router.get('/providers', asyncHandler(authController.providers));
router.post('/register', authLimiter, registerRules, validate, asyncHandler(authController.register));
router.post('/login', authLimiter, loginRules, validate, asyncHandler(authController.login));
router.post(
  '/google',
  authLimiter,
  googleLoginRules,
  validate,
  asyncHandler(authController.googleLogin),
);
router.post('/refresh', asyncHandler(authController.refresh));
router.post(
  '/verify-email',
  authLimiter,
  verifyEmailRules,
  validate,
  asyncHandler(authController.verifyEmail),
);
router.post(
  '/forgot-password',
  authLimiter,
  forgotPasswordRules,
  validate,
  asyncHandler(authController.forgotPassword),
);
router.post(
  '/reset-password',
  authLimiter,
  resetPasswordRules,
  validate,
  asyncHandler(authController.resetPassword),
);
router.post('/resend-verification', requireAuth, asyncHandler(authController.resendVerification));
router.post('/logout', requireAuth, asyncHandler(authController.logout));
router.get('/me', requireAuth, asyncHandler(authController.me));
router.patch('/preferences', requireAuth, asyncHandler(authController.updatePreferences));

export default router;
