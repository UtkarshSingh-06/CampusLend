import { Router } from 'express';
import { body, param } from 'express-validator';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAuth, requireVerified } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { sendSuccess } from '../utils/apiResponse.js';
import * as notificationService from '../services/notificationService.js';
import * as conversationService from '../services/conversationService.js';
import * as reportService from '../services/reportService.js';
import * as savedItemService from '../services/savedItemService.js';
import * as reputationService from '../services/reputationService.js';
import * as orgService from '../services/orgService.js';
import { notFound } from '../utils/errors.js';

const router = Router();

router.get(
  '/users/:id/profile',
  asyncHandler(async (req, res) => {
    const profile = await reputationService.getPublicProfile(req.params.id);
    sendSuccess(res, profile);
  }),
);

router.use(requireAuth);

router.get(
  '/notifications',
  asyncHandler(async (req, res) => {
    const items = await notificationService.listNotifications(req.user._id, {
      unreadOnly: req.query.unreadOnly === 'true',
    });
    sendSuccess(res, items);
  }),
);

router.post(
  '/notifications/read-all',
  asyncHandler(async (req, res) => {
    await notificationService.markAllRead(req.user._id);
    sendSuccess(res, { read: true });
  }),
);

router.post(
  '/notifications/:id/read',
  asyncHandler(async (req, res) => {
    const notification = await notificationService.markRead(req.user._id, req.params.id);
    if (!notification) throw notFound('Notification not found');
    sendSuccess(res, notification);
  }),
);

router.get(
  '/saved-items',
  asyncHandler(async (req, res) => {
    const items = await savedItemService.listSavedItems(req.user._id);
    sendSuccess(res, items);
  }),
);

router.post(
  '/saved-items/:itemId',
  requireVerified,
  asyncHandler(async (req, res) => {
    const result = await savedItemService.saveItem(
      req.user._id,
      req.params.itemId,
      req.organization?._id,
    );
    sendSuccess(res, result, 201);
  }),
);

router.delete(
  '/saved-items/:itemId',
  asyncHandler(async (req, res) => {
    const result = await savedItemService.unsaveItem(req.user._id, req.params.itemId);
    sendSuccess(res, result);
  }),
);

router.get(
  '/conversations',
  asyncHandler(async (req, res) => {
    const items = await conversationService.listConversations(req.user._id, req.organization._id);
    sendSuccess(res, items);
  }),
);

router.post(
  '/conversations',
  requireVerified,
  body('participantId').isMongoId(),
  body('itemId').optional().isMongoId(),
  body('loanId').optional().isMongoId(),
  validate,
  asyncHandler(async (req, res) => {
    const conversation = await conversationService.createConversation({
      organizationId: req.organization._id,
      userId: req.user._id,
      participantId: req.body.participantId,
      itemId: req.body.itemId,
      loanId: req.body.loanId,
    });
    sendSuccess(res, conversation, 201);
  }),
);

router.get(
  '/conversations/:id/messages',
  param('id').isMongoId(),
  validate,
  asyncHandler(async (req, res) => {
    const messages = await conversationService.listMessages(
      req.params.id,
      req.user._id,
      req.organization._id,
    );
    sendSuccess(res, messages);
  }),
);

router.post(
  '/conversations/:id/messages',
  requireVerified,
  param('id').isMongoId(),
  body('body').trim().notEmpty().isLength({ max: 2000 }),
  validate,
  asyncHandler(async (req, res) => {
    const message = await conversationService.sendMessage(
      req.params.id,
      req.user._id,
      req.organization._id,
      req.body.body,
    );
    sendSuccess(res, message, 201);
  }),
);

router.post(
  '/conversations/:id/read',
  param('id').isMongoId(),
  validate,
  asyncHandler(async (req, res) => {
    await conversationService.markConversationRead(
      req.params.id,
      req.user._id,
      req.organization._id,
    );
    sendSuccess(res, { read: true });
  }),
);

router.post(
  '/reports',
  requireVerified,
  body('targetType').isIn(['item', 'user', 'conversation']),
  body('targetId').isMongoId(),
  body('reason').trim().notEmpty().isLength({ max: 1000 }),
  validate,
  asyncHandler(async (req, res) => {
    const report = await reportService.createReport({
      organizationId: req.organization._id,
      reporterId: req.user._id,
      targetType: req.body.targetType,
      targetId: req.body.targetId,
      reason: req.body.reason,
    });
    sendSuccess(res, report, 201);
  }),
);

router.get(
  '/organizations/mine',
  asyncHandler(async (req, res) => {
    const items = await orgService.listMyOrganizations(req.user._id);
    sendSuccess(res, items);
  }),
);

router.post(
  '/organizations/join',
  body('slug').trim().notEmpty(),
  validate,
  asyncHandler(async (req, res) => {
    const result = await orgService.joinOrganization(req.user, req.body.slug);
    sendSuccess(res, result, 201);
  }),
);

export default router;
