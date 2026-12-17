import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as loanController from '../controllers/loanController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createLoanRules, listLoansRules } from '../validators/loanValidators.js';

const router = Router();

router.use(requireAuth);

router.get('/', listLoansRules, validate, asyncHandler(loanController.list));
router.post('/', createLoanRules, validate, asyncHandler(loanController.create));
router.get('/:id', asyncHandler(loanController.getOne));
router.post('/:id/approve', asyncHandler(loanController.approve));
router.post('/:id/reject', asyncHandler(loanController.reject));
router.post('/:id/cancel', asyncHandler(loanController.cancel));
router.post('/:id/borrowed', asyncHandler(loanController.borrowed));
router.post('/:id/returned', asyncHandler(loanController.returned));

export default router;