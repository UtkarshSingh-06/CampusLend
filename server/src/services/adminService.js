import { User } from '../models/User.js';
import { Item } from '../models/Item.js';
import { Loan } from '../models/Loan.js';
import { Membership } from '../models/Membership.js';
import { Organization } from '../models/Organization.js';
import { AuditLog } from '../models/AuditLog.js';
import { Report } from '../models/Report.js';
import { Dispute } from '../models/Dispute.js';
import { notFound, unprocessable } from '../utils/errors.js';
import { revokeAllRefreshTokens } from './sessionService.js';
import { USER_ROLES, ACCOUNT_STATUSES } from '../config/constants.js';

export async function writeAudit({ actor, organization, action, targetType, targetId, metadata }) {
  return AuditLog.create({ actor, organization, action, targetType, targetId, metadata });
}

export async function listUsers({ organizationId, q }) {
  const memberships = await Membership.find({ organization: organizationId }).select('user role status');
  const ids = memberships.map((m) => m.user);
  const filter = { _id: { $in: ids } };
  if (q) filter.$or = [{ name: new RegExp(q, 'i') }, { email: new RegExp(q, 'i') }];
  const users = await User.find(filter).sort({ createdAt: -1 }).limit(100);
  return users.map((user) => {
    const membership = memberships.find((m) => m.user.toString() === user._id.toString());
    return { ...user.toJSON(), membershipRole: membership?.role, membershipStatus: membership?.status };
  });
}

export async function setAccountStatus(actor, organizationId, userId, accountStatus) {
  if (!ACCOUNT_STATUSES.includes(accountStatus)) throw unprocessable('Invalid account status');
  const user = await User.findById(userId);
  if (!user) throw notFound('User not found');
  user.accountStatus = accountStatus;
  await user.save();
  if (accountStatus !== 'active') await revokeAllRefreshTokens(user._id);
  await writeAudit({
    actor: actor._id,
    organization: organizationId,
    action: 'account_status',
    targetType: 'user',
    targetId: user._id,
    metadata: { accountStatus },
  });
  return user;
}

export async function setUserRole(actor, organizationId, userId, role) {
  if (!USER_ROLES.includes(role)) throw unprocessable('Invalid role');
  if (role === 'platform_admin' && actor.role !== 'platform_admin') {
    throw unprocessable('Only a platform admin can grant platform admin');
  }
  const user = await User.findById(userId);
  if (!user) throw notFound('User not found');
  user.role = role;
  await user.save();
  await Membership.updateOne({ user: userId, organization: organizationId }, { $set: { role } });
  await writeAudit({
    actor: actor._id,
    organization: organizationId,
    action: 'role_change',
    targetType: 'user',
    targetId: user._id,
    metadata: { role },
  });
  return user;
}

export async function moderateItem(actor, organizationId, itemId, { isListed }) {
  const item = await Item.findOne({ _id: itemId, organization: organizationId });
  if (!item) throw notFound('Item not found');
  if (typeof isListed === 'boolean') item.isListed = isListed;
  await item.save();
  await writeAudit({
    actor: actor._id,
    organization: organizationId,
    action: 'item_moderation',
    targetType: 'item',
    targetId: item._id,
    metadata: { isListed: item.isListed },
  });
  return item;
}

export async function listOrganizations() {
  return Organization.find().sort({ name: 1 });
}

export async function createOrganization(actor, { name, slug, emailDomains }) {
  const org = await Organization.create({
    name,
    slug,
    emailDomains: emailDomains || [],
    status: 'active',
  });
  await writeAudit({
    actor: actor._id,
    action: 'organization_create',
    targetType: 'organization',
    targetId: org._id,
    metadata: { slug },
  });
  return org;
}

export async function getAnalytics(organizationId) {
  const [users, items, loans, openReports, openDisputes] = await Promise.all([
    Membership.countDocuments({ organization: organizationId, status: 'active' }),
    Item.countDocuments({ organization: organizationId }),
    Loan.countDocuments({ organization: organizationId }),
    Report.countDocuments({ organization: organizationId, status: 'open' }),
    Dispute.countDocuments({ organization: organizationId, status: 'open' }),
  ]);
  return { users, items, loans, openReports, openDisputes };
}

export async function listAuditLogs(organizationId) {
  return AuditLog.find({ organization: organizationId }).sort({ createdAt: -1 }).limit(100);
}
