import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as loanController from '../controllers/loanController.js';
import { requireAuth, requireVerified } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createLoanRules, listLoansRules } from '../validators/loanValidators.js';
import { idempotency } from '../middleware/idempotency.js';
import { body } from 'express-validator';

const router = Router();

router.use(requireAuth);
router.use(requireVerified);
router.use(idempotency);

router.get('/', listLoansRules, validate, asyncHandler(loanController.list));
router.post('/', createLoanRules, validate, asyncHandler(loanController.create));
router.get('/:id', asyncHandler(loanController.getOne));
router.get('/:id/history', asyncHandler(loanController.history));
router.post('/:id/approve', asyncHandler(loanController.approve));
router.post('/:id/reject', asyncHandler(loanController.reject));
router.post('/:id/cancel', asyncHandler(loanController.cancel));
router.post('/:id/borrowed', asyncHandler(loanController.borrowed));
router.post('/:id/returned', asyncHandler(loanController.returned));
router.post(
  '/:id/extension',
  body('dueDate').isISO8601(),
  validate,
  asyncHandler(loanController.requestExtension),
);
router.post('/:id/extension/approve', asyncHandler(loanController.approveExtension));
router.post('/:id/extension/reject', asyncHandler(loanController.rejectExtension));
router.post(
  '/:id/disputes',
  body('reason').trim().notEmpty().isLength({ max: 2000 }),
  validate,
  asyncHandler(loanController.openDispute),
);

export default router;