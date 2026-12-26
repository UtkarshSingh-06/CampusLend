import * as loanService from '../services/loanService.js';
import * as loanOpsService from '../services/loanOpsService.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function create(req, res) {
  const loan = await loanService.createLoanRequest(
    req.user._id,
    req.body.itemId,
    req.body.message,
    req.organization?._id,
  );
  sendSuccess(res, loan, 201);
}

export async function getOne(req, res) {
  const loan = await loanService.getLoanById(req.params.id, req.user._id);
  sendSuccess(res, loan);
}

export async function list(req, res) {
  const result = await loanService.listLoansForUser(
    req.user._id,
    req.query.role || 'all',
    Number(req.query.page) || 1,
    Number(req.query.limit) || 20,
  );
  sendSuccess(res, result.items, 200, {
    total: result.total,
    page: result.page,
    pages: result.pages,
  });
}

export async function approve(req, res) {
  const loan = await loanService.approveLoan(req.params.id, req.user._id);
  sendSuccess(res, loan);
}

export async function reject(req, res) {
  const loan = await loanService.rejectLoan(req.params.id, req.user._id);
  sendSuccess(res, loan);
}

export async function cancel(req, res) {
  const loan = await loanService.cancelLoan(req.params.id, req.user._id);
  sendSuccess(res, loan);
}

export async function borrowed(req, res) {
  const loan = await loanService.markBorrowed(req.params.id, req.user._id);
  sendSuccess(res, loan);
}

export async function returned(req, res) {
  const loan = await loanService.markReturned(req.params.id, req.user._id);
  sendSuccess(res, loan);
}

export async function history(req, res) {
  const events = await loanOpsService.getLoanHistory(req.params.id, req.user._id);
  sendSuccess(res, events);
}

export async function requestExtension(req, res) {
  const loan = await loanOpsService.requestExtension(
    req.params.id,
    req.user._id,
    req.body.dueDate,
  );
  sendSuccess(res, loan);
}

export async function approveExtension(req, res) {
  const loan = await loanOpsService.decideExtension(req.params.id, req.user._id, true);
  sendSuccess(res, loan);
}

export async function rejectExtension(req, res) {
  const loan = await loanOpsService.decideExtension(req.params.id, req.user._id, false);
  sendSuccess(res, loan);
}

export async function openDispute(req, res) {
  const dispute = await loanOpsService.openDispute(req.params.id, req.user._id, req.body.reason);
  sendSuccess(res, dispute, 201);
}