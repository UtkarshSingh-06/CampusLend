import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as dashboardController from '../controllers/dashboardController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/analytics', requireAuth, asyncHandler(dashboardController.analytics));

export default router;