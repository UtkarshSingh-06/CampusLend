import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';
import { sendMail } from './mailer.js';

export async function notifyUser({
  userId,
  organizationId,
  type,
  title,
  body,
  data,
}) {
  const user = await User.findById(userId);
  if (!user) return null;

  const notification = await Notification.create({
    user: userId,
    organization: organizationId,
    type,
    title,
    body,
    data,
    emailStatus: user.notificationPreferences?.email === false ? 'skipped' : 'pending',
  });

  if (notification.emailStatus === 'pending') {
    await deliverEmail(notification, user.email);
  }
  return notification;
}

async function deliverEmail(notification, email) {
  try {
    await sendMail({
      to: email,
      subject: notification.title,
      text: notification.body,
    });
    notification.emailStatus = 'sent';
    notification.emailAttempts += 1;
    await notification.save();
  } catch {
    notification.emailStatus = 'failed';
    notification.emailAttempts += 1;
    await notification.save();
  }
}

export async function retryFailedEmails(limit = 20) {
  const failed = await Notification.find({
    emailStatus: 'failed',
    emailAttempts: { $lt: 5 },
  }).limit(limit);
  for (const notification of failed) {
    const user = await User.findById(notification.user);
    if (!user) continue;
    await deliverEmail(notification, user.email);
  }
  return failed.length;
}

export async function listNotifications(userId, { unreadOnly = false } = {}) {
  const filter = { user: userId };
  if (unreadOnly) filter.readAt = { $exists: false };
  return Notification.find(filter).sort({ createdAt: -1 }).limit(50);
}

export async function markRead(userId, notificationId) {
  return Notification.findOneAndUpdate(
    { _id: notificationId, user: userId },
    { $set: { readAt: new Date() } },
    { new: true },
  );
}

export async function markAllRead(userId) {
  await Notification.updateMany(
    { user: userId, readAt: { $exists: false } },
    { $set: { readAt: new Date() } },
  );
}
