import { Router } from 'express';
import { requireAuth, requireVerified } from '../middleware/auth.js';
import { itemImageUpload } from '../middleware/upload.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as uploadController from '../controllers/uploadController.js';
import { AppError } from '../utils/errors.js';

const router = Router();

router.post(
  '/',
  requireAuth,
  requireVerified,
  (req, res, next) => {
    itemImageUpload(req, res, (err) => {
      if (err) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return next(new AppError('Image must be 5 MB or smaller', 422));
        }
        return next(new AppError(err.message, 422));
      }
      next();
    });
  },
  asyncHandler(uploadController.uploadItemImage),
);

export default router;