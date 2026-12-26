import { Payment } from '../models/Payment.js';
import { Loan } from '../models/Loan.js';
import { idsEqual } from '../authz/policies.js';
import { conflict, forbidden, notFound, unprocessable } from '../utils/errors.js';
import {
  constructStripeEvent,
  createCheckoutSession,
  getPaymentProvider,
  refundProviderPayment,
} from './paymentGateway.js';
import { recordLoanEvent } from './loanEventService.js';
import { notifyUser } from './notificationService.js';

function assertBorrower(loan, userId) {
  if (!idsEqual(loan.borrower, userId)) {
    throw forbidden('Only the borrower can pay for this loan');
  }
}

export async function createLoanCheckout(loanId, userId) {
  const loan = await Loan.findById(loanId).populate('item', 'title');
  if (!loan) throw notFound('Loan not found');
  assertBorrower(loan, userId);
  if (loan.status !== 'approved') {
    throw unprocessable('Payment is only required after a loan is approved');
  }
  if (!loan.amountDueCents) {
    throw unprocessable('This loan does not require payment');
  }
  if (loan.paymentStatus === 'paid') {
    throw conflict('This loan is already paid');
  }

  const existing = await Payment.findOne({ loan: loan._id, status: 'pending' }).sort({
    createdAt: -1,
  });
  if (existing?.checkoutUrl) {
    return existing;
  }

  const payment = await Payment.create({
    loan: loan._id,
    organization: loan.organization,
    borrower: loan.borrower,
    owner: loan.owner,
    amountCents: loan.amountDueCents,
    depositCents: loan.depositCents || 0,
    rentalFeeCents: loan.rentalFeeCents || 0,
    currency: process.env.PAYMENT_CURRENCY || 'usd',
    provider: getPaymentProvider() === 'stripe' ? 'stripe' : 'local',
  });

  const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
  const session = await createCheckoutSession({
    payment,
    itemTitle: loan.item?.title || 'Campus loan',
    successUrl: `${clientUrl}/payments/${payment._id}?status=success`,
    cancelUrl: `${clientUrl}/payments/${payment._id}?status=cancel`,
  });

  payment.provider = session.provider;
  payment.providerSessionId = session.sessionId;
  payment.checkoutUrl = session.checkoutUrl;
  await payment.save();
  return payment;
}

export async function getPaymentForUser(paymentId, userId) {
  const payment = await Payment.findById(paymentId).populate('loan');
  if (!payment) throw notFound('Payment not found');
  if (!idsEqual(payment.borrower, userId) && !idsEqual(payment.owner, userId)) {
    throw forbidden('Not allowed to view this payment');
  }
  return payment;
}

export async function listPaymentsForUser(userId) {
  return Payment.find({ $or: [{ borrower: userId }, { owner: userId }] })
    .sort({ createdAt: -1 })
    .limit(50)
    .populate('loan');
}

async function markPaymentPaid(payment, providerPaymentId) {
  if (payment.status === 'paid') return payment;
  payment.status = 'paid';
  payment.providerPaymentId = providerPaymentId || payment.providerPaymentId;
  payment.paidAt = new Date();
  await payment.save();

  const loan = await Loan.findById(payment.loan);
  if (loan) {
    loan.paymentStatus = 'paid';
    await loan.save();
    await recordLoanEvent(loan._id, 'payment_paid', payment.borrower, {
      paymentId: payment._id,
      amountCents: payment.amountCents,
    }).catch(() => {});
    await notifyUser({
      userId: loan.owner,
      organizationId: loan.organization,
      type: 'payment_paid',
      title: 'Loan payment received',
      body: 'The borrower paid the deposit and rental fee.',
      data: { loanId: loan._id, paymentId: payment._id },
    }).catch(() => {});
  }
  return payment;
}

export async function confirmLocalPayment(paymentId, userId, card = {}) {
  if (getPaymentProvider() !== 'local') {
    throw unprocessable('Local payment confirmation is disabled');
  }
  const payment = await Payment.findById(paymentId);
  if (!payment) throw notFound('Payment not found');
  assertBorrower(payment, userId);
  if (payment.status === 'paid') return payment;
  if (payment.status !== 'pending') {
    throw unprocessable('This payment cannot be confirmed');
  }

  const number = String(card.cardNumber || '').replace(/\s+/g, '');
  const cvc = String(card.cvc || '');
  if (!/^\d{13,19}$/.test(number) || !/^\d{3,4}$/.test(cvc)) {
    throw unprocessable('Enter a valid test card number and CVC');
  }
  if (number === '4000000000000002') {
    throw unprocessable('Card was declined');
  }
  if (number !== '4242424242424242') {
    throw unprocessable('Use the local test card 4242 4242 4242 4242');
  }
  return markPaymentPaid(payment, `local_pi_${payment._id}`);
}

export async function handleStripeWebhook(rawBody, signature) {
  const event = constructStripeEvent(rawBody, signature);
  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    const paymentId = session.metadata?.paymentId || session.client_reference_id;
    const payment = await Payment.findById(paymentId);
    if (payment) {
      await markPaymentPaid(payment, session.payment_intent);
    }
  }
  return { received: true };
}

export async function refundLoanPayment(loan, { depositOnly = false } = {}) {
  if (!loan || loan.paymentStatus !== 'paid') return null;
  const payment = await Payment.findOne({ loan: loan._id, status: 'paid' }).sort({ createdAt: -1 });
  if (!payment) return null;

  const refundable = depositOnly
    ? Math.max((payment.depositCents || 0) - (payment.refundedCents || 0), 0)
    : payment.amountCents - (payment.refundedCents || 0);
  if (refundable <= 0) return payment;

  await refundProviderPayment(payment, refundable);
  payment.refundedCents = (payment.refundedCents || 0) + refundable;
  payment.refundedAt = new Date();
  payment.status =
    payment.refundedCents >= payment.amountCents ? 'refunded' : 'partially_refunded';
  await payment.save();

  loan.paymentStatus = payment.status;
  await loan.save();
  await recordLoanEvent(loan._id, 'payment_refunded', null, {
    paymentId: payment._id,
    refundedCents: refundable,
  }).catch(() => {});
  await notifyUser({
    userId: loan.borrower,
    organizationId: loan.organization,
    type: 'payment_refunded',
    title: 'Payment refunded',
    body: depositOnly
      ? 'Your security deposit was refunded after the return.'
      : 'Your loan payment was refunded.',
    data: { loanId: loan._id, paymentId: payment._id },
  }).catch(() => {});
  return payment;
}
