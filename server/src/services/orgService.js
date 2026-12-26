import { Organization } from '../models/Organization.js';
import { Membership } from '../models/Membership.js';
import { conflict, notFound, unprocessable } from '../utils/errors.js';
import { ensureMembership } from './tenantService.js';

export async function listMyOrganizations(userId) {
  const memberships = await Membership.find({ user: userId, status: 'active' }).populate(
    'organization',
  );
  return memberships.map((m) => ({
    membershipId: m._id,
    role: m.role,
    verificationStatus: m.verificationStatus,
    organization: m.organization,
  }));
}

export async function joinOrganization(user, slug) {
  const org = await Organization.findOne({ slug: String(slug).toLowerCase(), status: 'active' });
  if (!org) throw notFound('Organization not found');
  if (org.emailDomains?.length) {
    const domain = user.email.split('@')[1];
    if (!org.emailDomains.includes(domain)) {
      throw unprocessable('Your email domain is not allowed for this organization');
    }
  }
  const existing = await Membership.findOne({ user: user._id, organization: org._id });
  if (existing) throw conflict('Already a member of this organization');
  const membership = await ensureMembership(user._id, org._id, 'student');
  if (user.emailVerified) {
    membership.verificationStatus = 'verified';
    await membership.save();
  }
  return { organization: org, membership };
}

export async function updateOrganization(orgId, updates) {
  const org = await Organization.findById(orgId);
  if (!org) throw notFound('Organization not found');
  if (updates.name) org.name = updates.name;
  if (Array.isArray(updates.emailDomains)) org.emailDomains = updates.emailDomains;
  if (updates.settings) org.settings = { ...org.settings, ...updates.settings };
  await org.save();
  return org;
}
