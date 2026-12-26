import { Loan } from '../models/Loan.js';
import { Dispute } from '../models/Dispute.js';
import { idsEqual, isOwner } from '../authz/policies.js';
import { forbidden, notFound, unprocessable, conflict } from '../utils/errors.js';
import { recordLoanEvent, listLoanEvents } from './loanEventService.js';
import { notifyUser } from './notificationService.js';

function assertParty(loan, userId) {
  if (!idsEqual(loan.borrower, userId) && !idsEqual(loan.owner, userId)) {
    throw forbidden('Not allowed to access this loan');
  }
}

export async function requestExtension(loanId, borrowerId, requestedDueDate) {
  const loan = await Loan.findById(loanId);
  if (!loan) throw notFound('Loan not found');
  if (!idsEqual(loan.borrower, borrowerId)) {
    throw forbidden('Only the borrower can request an extension');
  }
  if (loan.status !== 'borrowed') {
    throw unprocessable('Extensions are only available for borrowed items');
  }
  const nextDue = new Date(requestedDueDate);
  if (Number.isNaN(nextDue.getTime()) || nextDue <= (loan.dueDate || new Date())) {
    throw unprocessable('Requested due date must be after the current due date');
  }
  loan.extensionStatus = 'requested';
  loan.extensionRequestedDueDate = nextDue;
  await loan.save();
  await recordLoanEvent(loan._id, 'extension_requested', borrowerId, { requestedDueDate: nextDue });
  await notifyUser({
    userId: loan.owner,
    organizationId: loan.organization,
    type: 'extension_requested',
    title: 'Extension requested',
    body: 'The borrower asked to extend this loan.',
    data: { loanId: loan._id },
  }).catch(() => {});
  return loan;
}

export async function decideExtension(loanId, ownerId, approve) {
  const loan = await Loan.findById(loanId);
  if (!loan) throw notFound('Loan not found');
  if (!isOwner(loan.owner, ownerId)) {
    throw forbidden('Only the owner can decide an extension');
  }
  if (loan.extensionStatus !== 'requested') {
    throw unprocessable('No extension request is pending');
  }
  if (approve) {
    loan.dueDate = loan.extensionRequestedDueDate;
    loan.extensionStatus = 'approved';
    loan.dueSoonNotifiedAt = undefined;
    loan.overdueNotifiedAt = undefined;
  } else {
    loan.extensionStatus = 'rejected';
  }
  await loan.save();
  await recordLoanEvent(loan._id, approve ? 'extension_approved' : 'extension_rejected', ownerId, {
    dueDate: loan.dueDate,
  });
  await notifyUser({
    userId: loan.borrower,
    organizationId: loan.organization,
    type: approve ? 'extension_approved' : 'extension_rejected',
    title: approve ? 'Extension approved' : 'Extension rejected',
    body: approve ? 'Your loan due date was extended.' : 'Your extension request was rejected.',
    data: { loanId: loan._id },
  }).catch(() => {});
  return loan;
}

export async function openDispute(loanId, userId, reason) {
  const loan = await Loan.findById(loanId);
  if (!loan) throw notFound('Loan not found');
  assertParty(loan, userId);
  if (!['borrowed', 'returned', 'approved'].includes(loan.status)) {
    throw unprocessable('Disputes can be opened for approved, borrowed, or returned loans');
  }
  const existing = await Dispute.findOne({ loan: loanId, status: 'open' });
  if (existing) throw conflict('An open dispute already exists for this loan');
  const dispute = await Dispute.create({
    loan: loanId,
    organization: loan.organization,
    openedBy: userId,
    reason,
  });
  await recordLoanEvent(loan._id, 'dispute_opened', userId, { disputeId: dispute._id, reason });
  const other = idsEqual(loan.owner, userId) ? loan.borrower : loan.owner;
  await notifyUser({
    userId: other,
    organizationId: loan.organization,
    type: 'dispute_opened',
    title: 'Dispute opened',
    body: 'A dispute was opened on this loan.',
    data: { loanId: loan._id, disputeId: dispute._id },
  }).catch(() => {});
  return dispute;
}

export async function resolveDispute(disputeId, actorId, resolution) {
  const dispute = await Dispute.findById(disputeId);
  if (!dispute) throw notFound('Dispute not found');
  if (dispute.status !== 'open') throw unprocessable('Dispute is already resolved');
  dispute.status = 'resolved';
  dispute.resolution = resolution;
  dispute.resolvedBy = actorId;
  await dispute.save();
  await recordLoanEvent(dispute.loan, 'dispute_resolved', actorId, { disputeId, resolution });
  return dispute;
}

export async function listDisputes({ organizationId, status } = {}) {
  const filter = {};
  if (organizationId) filter.organization = organizationId;
  if (status) filter.status = status;
  return Dispute.find(filter).sort({ createdAt: -1 }).limit(100);
}

export async function getLoanHistory(loanId, userId) {
  const loan = await Loan.findById(loanId);
  if (!loan) throw notFound('Loan not found');
  assertParty(loan, userId);
  return listLoanEvents(loanId);
}
