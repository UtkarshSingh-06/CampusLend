import { Loan } from '../models/Loan.js';
import { Item } from '../models/Item.js';
import {
  notFound,
  forbidden,
  conflict,
  unprocessable,
} from '../utils/errors.js';
import {
  transitionToApproved,
  transitionToRejected,
  transitionToCancelled,
  transitionToBorrowed,
  transitionToReturned,
} from './loanTransitionService.js';
import { ACTIVE_LOAN_STATUSES } from '../config/constants.js';
import { runInTransaction } from '../utils/runInTransaction.js';
import { idsEqual } from '../authz/policies.js';

const LOAN_PARTY_POPULATE = [
  { path: 'item' },
  { path: 'borrower', select: 'name' },
  { path: 'owner', select: 'name' },
];

export async function createLoanRequest(borrowerId, itemId, message, organizationId = null) {
  const loan = await runInTransaction(async (session) => {
    const item = await Item.findById(itemId).session(session);
    if (!item) throw notFound('Item not found');
    if (
      organizationId &&
      item.organization &&
      item.organization.toString() !== organizationId.toString()
    ) {
      throw notFound('Item not found');
    }
    if (idsEqual(item.owner, borrowerId)) {
      throw forbidden('You cannot request your own item');
    }
    if (!item.isListed) {
      throw unprocessable('Item is not listed for lending');
    }
    if (!item.isAvailable) {
      throw conflict('Item is currently unavailable');
    }

    const activeAsBorrower = await Loan.findOne({
      item: itemId,
      borrower: borrowerId,
      status: { $in: ['requested', ...ACTIVE_LOAN_STATUSES] },
    }).session(session);
    if (activeAsBorrower) {
      throw conflict('You already have an active request or loan for this item');
    }

    const now = new Date();
    const doc = new Loan({
      item: itemId,
      borrower: borrowerId,
      owner: item.owner,
      organization: item.organization,
      status: 'requested',
      message,
      requestedAt: now,
      statusHistory: [{ status: 'requested', at: now, by: borrowerId }],
    });

    try {
      await doc.save({ session });
    } catch (err) {
      if (err.code === 11000) {
        throw conflict('Duplicate request for this item');
      }
      throw err;
    }

    const itemStillThere = await Item.findById(itemId).session(session);
    if (!itemStillThere) {
      throw conflict('Item no longer exists');
    }

    return doc;
  });

  return loan.populate(LOAN_PARTY_POPULATE);
}

export async function getLoanById(loanId, userId) {
  const loan = await Loan.findById(loanId).populate(LOAN_PARTY_POPULATE);
  if (!loan) throw notFound('Loan not found');
  if (!idsEqual(loan.borrower, userId) && !idsEqual(loan.owner, userId)) {
    throw forbidden('Not allowed to view this loan');
  }
  return loan;
}

export async function listLoansForUser(userId, role = 'all', page = 1, limit = 20) {
  const skip = (page - 1) * limit;
  const filter = {};
  if (role === 'borrowing') filter.borrower = userId;
  else if (role === 'lending') filter.owner = userId;
  else {
    filter.$or = [{ borrower: userId }, { owner: userId }];
  }

  const [items, total] = await Promise.all([
    Loan.find(filter)
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('item')
      .populate('borrower', 'name')
      .populate('owner', 'name'),
    Loan.countDocuments(filter),
  ]);

  return { items, total, page, pages: Math.ceil(total / limit) || 1 };
}

export const approveLoan = (loanId, ownerId) => transitionToApproved(loanId, ownerId);
export const rejectLoan = (loanId, ownerId) => transitionToRejected(loanId, ownerId);
export const cancelLoan = (loanId, borrowerId) => transitionToCancelled(loanId, borrowerId);
export const markBorrowed = (loanId, ownerId) => transitionToBorrowed(loanId, ownerId);
export const markReturned = (loanId, ownerId) => transitionToReturned(loanId, ownerId);