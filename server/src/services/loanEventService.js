import { LoanEvent } from '../models/LoanEvent.js';

export async function recordLoanEvent(loanId, type, actorId, payload = {}) {
  return LoanEvent.create({
    loan: loanId,
    type,
    actor: actorId,
    payload,
  });
}

export async function listLoanEvents(loanId) {
  return LoanEvent.find({ loan: loanId }).sort({ createdAt: 1 });
}
