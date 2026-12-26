import { Loan } from '../models/Loan.js';
import { Item } from '../models/Item.js';
import { runInTransaction } from '../utils/runInTransaction.js';
import { recordLoanEvent } from './loanEventService.js';
import { notifyUser } from './notificationService.js';
import { retryFailedEmails } from './notificationService.js';
import { refundLoanPayment } from './paymentService.js';
import { logger } from '../utils/logger.js';

const DAY_MS = 24 * 60 * 60 * 1000;

export async function expireUnpickedApprovals(now = new Date()) {
  const expired = await Loan.find({
    status: 'approved',
    pickupDeadline: { $lt: now },
  }).limit(100);

  let count = 0;
  for (const loan of expired) {
    await runInTransaction(async (session) => {
      const current = await Loan.findById(loan._id).session(session);
      if (!current || current.status !== 'approved') return;
      current.status = 'cancelled';
      current.cancelledAt = now;
      current.statusHistory.push({ status: 'cancelled', at: now, by: current.owner });
      await current.save({ session });
      const item = await Item.findById(current.item).session(session);
      if (item?.isListed) {
        item.isAvailable = true;
        await item.save({ session });
      }
    });
    const cancelled = await Loan.findById(loan._id);
    if (cancelled?.paymentStatus === 'paid') {
      await refundLoanPayment(cancelled, { depositOnly: false }).catch(() => {});
    }
    await recordLoanEvent(loan._id, 'pickup_expired', null, { pickupDeadline: loan.pickupDeadline });
    await notifyUser({
      userId: loan.borrower,
      organizationId: loan.organization,
      type: 'pickup_expired',
      title: 'Pickup window expired',
      body: 'The approved loan was cancelled because pickup did not happen in time.',
      data: { loanId: loan._id },
    }).catch(() => {});
    await notifyUser({
      userId: loan.owner,
      organizationId: loan.organization,
      type: 'pickup_expired',
      title: 'Pickup window expired',
      body: 'An approved loan was cancelled and the item is available again.',
      data: { loanId: loan._id },
    }).catch(() => {});
    count += 1;
  }
  return count;
}

export async function notifyOverdueLoans(now = new Date()) {
  const overdue = await Loan.find({
    status: 'borrowed',
    dueDate: { $lt: now },
    overdueNotifiedAt: { $exists: false },
  }).limit(100);

  for (const loan of overdue) {
    loan.overdueNotifiedAt = now;
    await loan.save();
    await recordLoanEvent(loan._id, 'overdue', null, { dueDate: loan.dueDate });
    await notifyUser({
      userId: loan.borrower,
      organizationId: loan.organization,
      type: 'loan_overdue',
      title: 'Loan overdue',
      body: 'This borrowed item is past its return date.',
      data: { loanId: loan._id },
    }).catch(() => {});
    await notifyUser({
      userId: loan.owner,
      organizationId: loan.organization,
      type: 'loan_overdue',
      title: 'Loan overdue',
      body: 'A borrowed item is past its return date.',
      data: { loanId: loan._id },
    }).catch(() => {});
  }
  return overdue.length;
}

export async function sendDueSoonReminders(now = new Date()) {
  const soon = new Date(now.getTime() + DAY_MS);
  const loans = await Loan.find({
    status: 'borrowed',
    dueDate: { $gte: now, $lte: soon },
    dueSoonNotifiedAt: { $exists: false },
  }).limit(100);

  for (const loan of loans) {
    loan.dueSoonNotifiedAt = now;
    await loan.save();
    await notifyUser({
      userId: loan.borrower,
      organizationId: loan.organization,
      type: 'due_soon',
      title: 'Return due soon',
      body: 'This borrowed item is due within 24 hours.',
      data: { loanId: loan._id },
    }).catch(() => {});
  }
  return loans.length;
}

export async function runScheduledJobs() {
  const expired = await expireUnpickedApprovals();
  const overdue = await notifyOverdueLoans();
  const reminders = await sendDueSoonReminders();
  const retried = await retryFailedEmails();
  logger.info('scheduled_jobs', { expired, overdue, reminders, retried });
  return { expired, overdue, reminders, retried };
}

export function startJobLoop(intervalMs = 60_000) {
  const timer = setInterval(() => {
    runScheduledJobs().catch((err) => logger.error('scheduled_jobs_failed', { error: err.message }));
  }, intervalMs);
  timer.unref?.();
  return timer;
}
