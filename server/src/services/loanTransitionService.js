import { Loan } from '../models/Loan.js';
import { Item } from '../models/Item.js';
import { LOAN_TRANSITIONS } from '../config/constants.js';
import {
  notFound,
  forbidden,
  conflict,
  unprocessable,
} from '../utils/errors.js';
import { runInTransaction } from '../utils/runInTransaction.js';
import { idsEqual, isOwner } from '../authz/policies.js';
import { DEFAULT_PICKUP_DEADLINE_DAYS } from '../config/constants.js';
import { recordLoanEvent } from './loanEventService.js';
import { notifyUser } from './notificationService.js';
import { refundLoanPayment } from './paymentService.js';

const LOAN_PARTY_POPULATE = [
  { path: 'item' },
  { path: 'borrower', select: 'name' },
  { path: 'owner', select: 'name' },
];

const DEFAULT_LOAN_DAYS = Number(process.env.DEFAULT_LOAN_DAYS) || 14;

function assertTransition(current, next) {
  const allowed = LOAN_TRANSITIONS[current];
  if (!allowed || !allowed.has(next)) {
    throw unprocessable(`Cannot transition loan from "${current}" to "${next}"`);
  }
}

function pushHistory(loan, status, userId) {
  loan.statusHistory.push({ status, at: new Date(), by: userId });
}

/**
 * Release item availability if listed; never changes isListed.
 */
async function releaseItemIfEligible(itemId, session) {
  const item = await Item.findById(itemId).session(session);
  if (!item) return;
  if (item.isListed) {
    item.isAvailable = true;
    await item.save({ session });
  }
}

async function autoRejectOtherPending(itemId, approvedLoanId, ownerId, session) {
  const others = await Loan.find({
    item: itemId,
    status: 'requested',
    _id: { $ne: approvedLoanId },
  }).session(session);

  const now = new Date();
  for (const loan of others) {
    loan.status = 'rejected';
    loan.rejectedAt = now;
    pushHistory(loan, 'rejected', ownerId);
    await loan.save({ session });
  }
}

/**
 * Dedicated transition: requested -> approved (transactional item reserve + competing rejects).
 */
export async function transitionToApproved(loanId, ownerId) {
  return runInTransaction(async (session) => {
    const loan = await Loan.findById(loanId).session(session);
    if (!loan) throw notFound('Loan not found');
    if (!isOwner(loan.owner, ownerId)) {
      throw forbidden('Only the item owner can approve requests');
    }
    assertTransition(loan.status, 'approved');

    const item = await Item.findOneAndUpdate(
      { _id: loan.item, isListed: true, isAvailable: true },
      { $set: { isAvailable: false } },
      { new: true, session },
    );
    if (!item) {
      throw conflict('Item is no longer available for approval');
    }

    const now = new Date();
    loan.status = 'approved';
    loan.approvedAt = now;
    loan.dueDate = new Date(now.getTime() + DEFAULT_LOAN_DAYS * 24 * 60 * 60 * 1000);
    loan.pickupDeadline = new Date(
      now.getTime() + DEFAULT_PICKUP_DEADLINE_DAYS * 24 * 60 * 60 * 1000,
    );
    loan.depositCents = item.depositCents || 0;
    loan.rentalFeeCents = item.rentalFeeCents || 0;
    loan.amountDueCents = loan.depositCents + loan.rentalFeeCents;
    loan.paymentStatus = loan.amountDueCents > 0 ? 'unpaid' : 'not_required';
    pushHistory(loan, 'approved', ownerId);

    await loan.save({ session });
    await autoRejectOtherPending(loan.item, loan._id, ownerId, session);
    return loan;
  }).then(async (loan) => {
    await loan.populate(LOAN_PARTY_POPULATE);
    await afterTransition(loan, ownerId, 'approved');
    return loan;
  });
}

async function afterTransition(loan, actorId, type) {
  await recordLoanEvent(loan._id, type, actorId, { status: loan.status }).catch(() => {});
  const recipient = idsEqual(loan.owner, actorId) ? loan.borrower : loan.owner;
  const recipientId = recipient?._id || recipient;
  if (!recipientId) return;
  await notifyUser({
    userId: recipientId,
    organizationId: loan.organization,
    type: `loan_${type}`,
    title: `Loan ${type}`,
    body: `A loan was ${type}.`,
    data: { loanId: loan._id },
  }).catch(() => {});
}

/**
 * Generic transition helper for non-approval paths.
 */
async function executeTransition(loanId, actorId, nextStatus, session) {
  let q = Loan.findById(loanId).populate('item');
  if (session) q = q.session(session);
  const loan = await q;
  if (!loan) throw notFound('Loan not found');

  assertTransition(loan.status, nextStatus);

    if (nextStatus === 'rejected') {
      if (!isOwner(loan.owner, actorId)) throw forbidden('Only the owner can reject');
    } else if (nextStatus === 'cancelled') {
      if (!idsEqual(loan.borrower, actorId)) throw forbidden('Only the borrower can cancel');
      if (!['requested', 'approved'].includes(loan.status)) {
        throw forbidden('Cannot cancel loan in current state');
      }
    } else if (nextStatus === 'borrowed') {
      if (!isOwner(loan.owner, actorId)) throw forbidden('Only the owner can confirm handover');
      if (loan.paymentStatus === 'unpaid') {
        throw conflict('Borrower must pay the deposit and rental fee before handover');
      }
    } else if (nextStatus === 'returned') {
      if (!isOwner(loan.owner, actorId)) throw forbidden('Only the owner can confirm return');
    }

    const now = new Date();
    loan.status = nextStatus;
    pushHistory(loan, nextStatus, actorId);

    switch (nextStatus) {
      case 'rejected':
        loan.rejectedAt = now;
        break;
      case 'cancelled':
        loan.cancelledAt = now;
        if (loan.approvedAt || loan.borrowedAt) {
          await releaseItemIfEligible(loan.item._id || loan.item, session);
        }
        break;
      case 'borrowed':
        loan.borrowedAt = now;
        if (!loan.dueDate) {
          loan.dueDate = new Date(now.getTime() + DEFAULT_LOAN_DAYS * 24 * 60 * 60 * 1000);
        }
        break;
      case 'returned':
        loan.returnedAt = now;
        await releaseItemIfEligible(loan.item._id || loan.item, session);
        break;
      default:
        break;
    }

  const saveOpts = session ? { session } : {};
  await loan.save(saveOpts);
  if (nextStatus === 'cancelled' && loan.paymentStatus === 'paid') {
    await refundLoanPayment(loan, { depositOnly: false });
  }
  if (nextStatus === 'returned') {
    await refundLoanPayment(loan, { depositOnly: true });
  }
  await loan.populate(LOAN_PARTY_POPULATE);
  await afterTransition(loan, actorId, nextStatus);
  return loan;
}

export async function applyLoanTransition(loanId, actorId, nextStatus) {
  if (nextStatus === 'cancelled' || nextStatus === 'returned') {
    return runInTransaction((session) => executeTransition(loanId, actorId, nextStatus, session));
  }
  return executeTransition(loanId, actorId, nextStatus, null);
}

/** Dedicated transitions (each validates actor + state machine). */
export const transitionToRejected = (loanId, ownerId) =>
  applyLoanTransition(loanId, ownerId, 'rejected');

export const transitionToCancelled = (loanId, borrowerId) =>
  applyLoanTransition(loanId, borrowerId, 'cancelled');

export const transitionToBorrowed = (loanId, ownerId) =>
  applyLoanTransition(loanId, ownerId, 'borrowed');

export const transitionToReturned = (loanId, ownerId) =>
  applyLoanTransition(loanId, ownerId, 'returned');