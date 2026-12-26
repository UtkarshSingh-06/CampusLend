import { Review } from '../models/Review.js';
import { Loan } from '../models/Loan.js';
import {
  notFound,
  forbidden,
  conflict,
  unprocessable,
} from '../utils/errors.js';
import { idsEqual } from '../authz/policies.js';

export async function createReview(userId, loanId, { rating, comment }) {
  const loan = await Loan.findById(loanId);
  if (!loan) throw notFound('Loan not found');
  if (loan.status !== 'returned') {
    throw unprocessable('Reviews are only allowed after a completed loan');
  }

  const isBorrower = idsEqual(loan.borrower, userId);
  const isOwner = idsEqual(loan.owner, userId);
  if (!isBorrower && !isOwner) {
    throw forbidden('Only loan participants can leave a review');
  }

  const reviewee = isBorrower ? loan.owner : loan.borrower;

  try {
    const review = await Review.create({
      loan: loanId,
      organization: loan.organization,
      reviewer: userId,
      reviewee,
      rating,
      comment,
    });
    return review.populate(['reviewer', 'reviewee'], 'name');
  } catch (err) {
    if (err.code === 11000) {
      throw conflict('You have already reviewed this loan');
    }
    throw err;
  }
}