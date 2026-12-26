import { Report } from '../models/Report.js';
import { Item } from '../models/Item.js';
import { User } from '../models/User.js';
import { Conversation } from '../models/Conversation.js';
import { notFound, unprocessable } from '../utils/errors.js';

async function assertTarget(targetType, targetId) {
  if (targetType === 'item') {
    const item = await Item.findById(targetId);
    if (!item) throw notFound('Item not found');
    return item;
  }
  if (targetType === 'user') {
    const user = await User.findById(targetId);
    if (!user) throw notFound('User not found');
    return user;
  }
  if (targetType === 'conversation') {
    const conversation = await Conversation.findById(targetId);
    if (!conversation) throw notFound('Conversation not found');
    return conversation;
  }
  throw unprocessable('Unsupported report target');
}

export async function createReport({ organizationId, reporterId, targetType, targetId, reason }) {
  await assertTarget(targetType, targetId);
  return Report.create({
    organization: organizationId,
    reporter: reporterId,
    targetType,
    targetId,
    reason,
  });
}

export async function listReports({ organizationId, status } = {}) {
  const filter = {};
  if (organizationId) filter.organization = organizationId;
  if (status) filter.status = status;
  return Report.find(filter).sort({ createdAt: -1 }).limit(100).populate('reporter', 'name');
}

export async function resolveReport(reportId, actorId, { status, resolutionNote }) {
  const report = await Report.findById(reportId);
  if (!report) throw notFound('Report not found');
  report.status = status;
  report.resolutionNote = resolutionNote;
  report.resolvedBy = actorId;
  await report.save();
  return report;
}
