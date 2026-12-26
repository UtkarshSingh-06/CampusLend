import { Router } from 'express';
import { body, param } from 'express-validator';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { validate } from '../middleware/validate.js';
import * as adminService from '../services/adminService.js';
import * as reportService from '../services/reportService.js';
import * as loanOpsService from '../services/loanOpsService.js';
import * as orgService from '../services/orgService.js';
import { runScheduledJobs } from '../services/jobService.js';

const router = Router();

router.use(requireAuth);
router.use(requireRole('moderator', 'institution_admin', 'platform_admin'));

router.get(
  '/ping',
  asyncHandler(async (_req, res) => {
    sendSuccess(res, { status: 'ok' });
  }),
);

router.get(
  '/analytics',
  asyncHandler(async (req, res) => {
    sendSuccess(res, await adminService.getAnalytics(req.organization._id));
  }),
);

router.get(
  '/users',
  asyncHandler(async (req, res) => {
    sendSuccess(res, await adminService.listUsers({ organizationId: req.organization._id, q: req.query.q }));
  }),
);

router.patch(
  '/users/:id/status',
  requireRole('institution_admin', 'platform_admin'),
  param('id').isMongoId(),
  body('accountStatus').isIn(['active', 'suspended', 'deactivated']),
  validate,
  asyncHandler(async (req, res) => {
    const user = await adminService.setAccountStatus(
      req.user,
      req.organization._id,
      req.params.id,
      req.body.accountStatus,
    );
    sendSuccess(res, user);
  }),
);

router.patch(
  '/users/:id/role',
  requireRole('institution_admin', 'platform_admin'),
  param('id').isMongoId(),
  body('role').isIn(['student', 'moderator', 'institution_admin', 'platform_admin']),
  validate,
  asyncHandler(async (req, res) => {
    const user = await adminService.setUserRole(
      req.user,
      req.organization._id,
      req.params.id,
      req.body.role,
    );
    sendSuccess(res, user);
  }),
);

router.patch(
  '/items/:id',
  param('id').isMongoId(),
  body('isListed').isBoolean(),
  validate,
  asyncHandler(async (req, res) => {
    const item = await adminService.moderateItem(req.user, req.organization._id, req.params.id, {
      isListed: req.body.isListed,
    });
    sendSuccess(res, item);
  }),
);

router.get(
  '/reports',
  asyncHandler(async (req, res) => {
    sendSuccess(
      res,
      await reportService.listReports({
        organizationId: req.organization._id,
        status: req.query.status,
      }),
    );
  }),
);

router.patch(
  '/reports/:id',
  param('id').isMongoId(),
  body('status').isIn(['reviewing', 'resolved', 'dismissed']),
  body('resolutionNote').optional().isLength({ max: 1000 }),
  validate,
  asyncHandler(async (req, res) => {
    const report = await reportService.resolveReport(req.params.id, req.user._id, req.body);
    await adminService.writeAudit({
      actor: req.user._id,
      organization: req.organization._id,
      action: 'report_resolution',
      targetType: 'report',
      targetId: report._id,
      metadata: { status: report.status },
    });
    sendSuccess(res, report);
  }),
);

router.get(
  '/disputes',
  asyncHandler(async (req, res) => {
    sendSuccess(
      res,
      await loanOpsService.listDisputes({
        organizationId: req.organization._id,
        status: req.query.status,
      }),
    );
  }),
);

router.post(
  '/disputes/:id/resolve',
  param('id').isMongoId(),
  body('resolution').trim().notEmpty().isLength({ max: 2000 }),
  validate,
  asyncHandler(async (req, res) => {
    const dispute = await loanOpsService.resolveDispute(
      req.params.id,
      req.user._id,
      req.body.resolution,
    );
    await adminService.writeAudit({
      actor: req.user._id,
      organization: req.organization._id,
      action: 'dispute_resolution',
      targetType: 'dispute',
      targetId: dispute._id,
    });
    sendSuccess(res, dispute);
  }),
);

router.get(
  '/audit-logs',
  requireRole('institution_admin', 'platform_admin'),
  asyncHandler(async (req, res) => {
    sendSuccess(res, await adminService.listAuditLogs(req.organization._id));
  }),
);

router.get(
  '/organizations',
  requireRole('platform_admin'),
  asyncHandler(async (_req, res) => {
    sendSuccess(res, await adminService.listOrganizations());
  }),
);

router.post(
  '/organizations',
  requireRole('platform_admin'),
  body('name').trim().notEmpty(),
  body('slug').trim().notEmpty(),
  body('emailDomains').optional().isArray(),
  validate,
  asyncHandler(async (req, res) => {
    sendSuccess(res, await adminService.createOrganization(req.user, req.body), 201);
  }),
);

router.patch(
  '/organizations/current',
  requireRole('institution_admin', 'platform_admin'),
  asyncHandler(async (req, res) => {
    sendSuccess(res, await orgService.updateOrganization(req.organization._id, req.body));
  }),
);

router.post(
  '/jobs/run',
  requireRole('institution_admin', 'platform_admin'),
  asyncHandler(async (_req, res) => {
    sendSuccess(res, await runScheduledJobs());
  }),
);

export default router;
