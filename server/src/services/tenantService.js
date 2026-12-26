import { Organization } from '../models/Organization.js';
import { Membership } from '../models/Membership.js';
import { forbidden } from '../utils/errors.js';

export const DEFAULT_ORG_SLUG = 'campus-community';

export async function ensureDefaultOrganization() {
  let org = await Organization.findOne({ slug: DEFAULT_ORG_SLUG });
  if (!org) {
    try {
      org = await Organization.create({
        name: 'Campus Community',
        slug: DEFAULT_ORG_SLUG,
        emailDomains: [],
        status: 'active',
      });
    } catch (err) {
      if (err?.code !== 11000) throw err;
      org = await Organization.findOne({ slug: DEFAULT_ORG_SLUG });
    }
  }
  return org;
}

export async function ensureMembership(userId, organizationId, role = 'student') {
  const existing = await Membership.findOne({ user: userId, organization: organizationId });
  if (existing) return existing;
  try {
    return await Membership.create({
      user: userId,
      organization: organizationId,
      role,
      verificationStatus: 'unverified',
      status: 'active',
    });
  } catch (err) {
    if (err?.code !== 11000) throw err;
    return Membership.findOne({ user: userId, organization: organizationId });
  }
}

export async function resolveActiveMembership(user, requestedOrgId = null) {
  if (requestedOrgId) {
    const membership = await Membership.findOne({
      user: user._id,
      organization: requestedOrgId,
      status: 'active',
    });
    if (!membership) throw forbidden('No active membership for that organization');
    return membership;
  }

  const memberships = await Membership.find({ user: user._id, status: 'active' }).sort({
    createdAt: 1,
  });
  if (memberships.length === 0) {
    const org = await ensureDefaultOrganization();
    return ensureMembership(user._id, org._id, user.role || 'student');
  }
  return memberships[0];
}

export async function getOrganizationForUser(user, requestedOrgId = null) {
  const membership = await resolveActiveMembership(user, requestedOrgId);
  const organization = await Organization.findById(membership.organization);
  if (!organization || organization.status !== 'active') {
    throw forbidden('Organization is not available');
  }
  return { membership, organization };
}
