import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema(
  {
    loan: { type: mongoose.Schema.Types.ObjectId, ref: 'Loan', required: true, index: true },
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization' },
    borrower: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amountCents: { type: Number, required: true, min: 1 },
    depositCents: { type: Number, default: 0 },
    rentalFeeCents: { type: Number, default: 0 },
    refundedCents: { type: Number, default: 0 },
    currency: { type: String, default: 'usd', lowercase: true },
    status: {
      type: String,
      enum: ['pending', 'paid', 'failed', 'refunded', 'partially_refunded'],
      default: 'pending',
    },
    provider: { type: String, enum: ['stripe', 'local'], required: true },
    providerSessionId: { type: String, index: true },
    providerPaymentId: { type: String },
    checkoutUrl: { type: String },
    paidAt: { type: Date },
    refundedAt: { type: Date },
  },
  { timestamps: true },
);

paymentSchema.index({ borrower: 1, createdAt: -1 });

export const Payment = mongoose.model('Payment', paymentSchema);
