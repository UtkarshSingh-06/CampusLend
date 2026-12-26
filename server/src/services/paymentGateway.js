import Stripe from 'stripe';
import { AppError, unprocessable } from '../utils/errors.js';

let stripeClient;

export function getPaymentProvider() {
  if (process.env.STRIPE_SECRET_KEY) return 'stripe';
  if (process.env.PAYMENT_PROVIDER === 'stripe') return 'stripe';
  if (process.env.NODE_ENV === 'production' && process.env.PAYMENT_PROVIDER !== 'local') {
    return 'none';
  }
  return process.env.PAYMENT_PROVIDER || 'local';
}

export function paymentGatewayStatus() {
  const provider = getPaymentProvider();
  if (provider === 'stripe') {
    const ready = Boolean(process.env.STRIPE_SECRET_KEY);
    return {
      provider,
      ready,
      reason: ready ? undefined : 'STRIPE_SECRET_KEY is not configured',
    };
  }
  if (provider === 'local') {
    return { provider: 'local', ready: true };
  }
  return {
    provider: 'none',
    ready: false,
    reason: 'Payment provider is not configured',
  };
}

function getStripe() {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new AppError('Stripe is not configured', 503);
  }
  if (!stripeClient) {
    stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY);
  }
  return stripeClient;
}

export async function createCheckoutSession({ payment, itemTitle, successUrl, cancelUrl }) {
  const provider = getPaymentProvider();
  if (provider === 'none' || (provider === 'stripe' && !process.env.STRIPE_SECRET_KEY)) {
    throw new AppError('Payment provider is not configured', 503);
  }

  if (provider === 'local') {
    const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
    return {
      provider: 'local',
      sessionId: `local_${payment._id}`,
      checkoutUrl: `${clientUrl}/payments/${payment._id}`,
    };
  }

  const stripe = getStripe();
  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    success_url: successUrl,
    cancel_url: cancelUrl,
    client_reference_id: payment._id.toString(),
    metadata: {
      paymentId: payment._id.toString(),
      loanId: payment.loan.toString(),
    },
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: payment.currency,
          unit_amount: payment.amountCents,
          product_data: {
            name: `CampusLend: ${itemTitle}`,
            description: 'Refundable deposit and rental fee for a campus loan',
          },
        },
      },
    ],
  });

  return {
    provider: 'stripe',
    sessionId: session.id,
    checkoutUrl: session.url,
  };
}

export async function refundProviderPayment(payment, amountCents) {
  if (payment.provider === 'local') {
    return { id: `local_refund_${payment._id}`, amountCents };
  }
  if (!payment.providerPaymentId) {
    throw unprocessable('Stripe payment is missing a charge reference');
  }
  const stripe = getStripe();
  const refund = await stripe.refunds.create({
    payment_intent: payment.providerPaymentId,
    amount: amountCents,
  });
  return { id: refund.id, amountCents };
}

export function constructStripeEvent(rawBody, signature) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    throw new AppError('STRIPE_WEBHOOK_SECRET is not configured', 503);
  }
  return getStripe().webhooks.constructEvent(rawBody, signature, secret);
}
