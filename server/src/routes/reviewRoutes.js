import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as reviewController from '../controllers/reviewController.js';
import { requireAuth, requireVerified } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createReviewRules } from '../validators/reviewValidators.js';

const router = Router();

router.post(
  '/',
  requireAuth,
  requireVerified,
  createReviewRules,
  validate,
  asyncHandler(reviewController.create),
);

export default router;