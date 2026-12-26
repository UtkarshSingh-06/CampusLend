import { getOrganizationForUser } from '../services/tenantService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/**
 * Resolve tenant from authenticated membership.
 * A client-supplied organization id is accepted only after membership is verified.
 */
export const resolveTenant = asyncHandler(async (req, _res, next) => {
  if (!req.user) return next();
  const requested = req.headers['x-organization-id'] || null;
  const { membership, organization } = await getOrganizationForUser(req.user, requested);
  req.membership = membership;
  req.organization = organization;
  next();
});
