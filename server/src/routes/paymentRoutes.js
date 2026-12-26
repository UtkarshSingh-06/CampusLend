import { Router } from 'express';
import { body, param } from 'express-validator';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAuth, requireVerified } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { sendSuccess } from '../utils/apiResponse.js';
import * as paymentService from '../services/paymentService.js';
import { paymentGatewayStatus } from '../services/paymentGateway.js';

const router = Router();

router.get(
  '/status',
  asyncHandler(async (_req, res) => {
    sendSuccess(res, paymentGatewayStatus());
  }),
);

router.use(requireAuth);
router.use(requireVerified);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    sendSuccess(res, await paymentService.listPaymentsForUser(req.user._id));
  }),
);

router.post(
  '/loans/:loanId/checkout',
  param('loanId').isMongoId(),
  validate,
  asyncHandler(async (req, res) => {
    const payment = await paymentService.createLoanCheckout(req.params.loanId, req.user._id);
    sendSuccess(res, payment, 201);
  }),
);

router.get(
  '/:id',
  param('id').isMongoId(),
  validate,
  asyncHandler(async (req, res) => {
    sendSuccess(res, await paymentService.getPaymentForUser(req.params.id, req.user._id));
  }),
);

router.post(
  '/:id/confirm',
  param('id').isMongoId(),
  body('cardNumber').trim().notEmpty(),
  body('cvc').trim().notEmpty(),
  validate,
  asyncHandler(async (req, res) => {
    const payment = await paymentService.confirmLocalPayment(req.params.id, req.user._id, req.body);
    sendSuccess(res, payment);
  }),
);

export default router;
