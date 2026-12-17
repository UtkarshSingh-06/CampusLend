import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as itemController from '../controllers/itemController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createItemRules,
  updateItemRules,
  listItemsRules,
} from '../validators/itemValidators.js';
import { body } from 'express-validator';

const router = Router();

router.get('/', listItemsRules, validate, asyncHandler(itemController.list));
router.get('/mine', requireAuth, asyncHandler(itemController.myItems));
router.get('/:id', asyncHandler(itemController.getOne));
router.post('/', requireAuth, createItemRules, validate, asyncHandler(itemController.create));
router.patch(
  '/:id',
  requireAuth,
  updateItemRules,
  validate,
  asyncHandler(itemController.update),
);
router.delete('/:id', requireAuth, asyncHandler(itemController.remove));
router.patch(
  '/:id/listed',
  requireAuth,
  body('isListed').isBoolean(),
  validate,
  asyncHandler(itemController.setListed),
);

export default router;