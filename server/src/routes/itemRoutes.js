import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as itemController from '../controllers/itemController.js';
import { requireAuth, requireVerified } from '../middleware/auth.js';
import { optionalAuth } from '../middleware/optionalAuth.js';
import { validate } from '../middleware/validate.js';
import {
  createItemRules,
  updateItemRules,
  listItemsRules,
} from '../validators/itemValidators.js';
import { body } from 'express-validator';

const router = Router();

router.get('/', optionalAuth, listItemsRules, validate, asyncHandler(itemController.list));
router.get('/mine', requireAuth, asyncHandler(itemController.myItems));
router.get('/:id', optionalAuth, asyncHandler(itemController.getOne));
router.post(
  '/',
  requireAuth,
  requireVerified,
  createItemRules,
  validate,
  asyncHandler(itemController.create),
);
router.patch(
  '/:id',
  requireAuth,
  requireVerified,
  updateItemRules,
  validate,
  asyncHandler(itemController.update),
);
router.delete('/:id', requireAuth, requireVerified, asyncHandler(itemController.remove));
router.patch(
  '/:id/listed',
  requireAuth,
  requireVerified,
  body('isListed').isBoolean(),
  validate,
  asyncHandler(itemController.setListed),
);

export default router;