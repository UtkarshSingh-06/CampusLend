import { unprocessable } from './errors.js';

export function toCents(amount, field = 'amount') {
  if (amount === undefined || amount === null || amount === '') return 0;
  const value = Number(amount);
  if (!Number.isFinite(value) || value < 0 || value > 500) {
    throw unprocessable(`${field} must be between 0 and 500`);
  }
  return Math.round(value * 100);
}

export function fromCents(cents = 0) {
  return Math.round(Number(cents) || 0) / 100;
}

export function formatMoney(cents = 0, currency = 'usd') {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency.toUpperCase(),
  }).format(fromCents(cents));
}
