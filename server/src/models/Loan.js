import mongoose from 'mongoose';
import { LOAN_STATUSES } from '../config/constants.js';

const statusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, enum: LOAN_STATUSES, required: true },
    at: { type: Date, required: true, default: Date.now },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { _id: false },
);

const loanSchema = new mongoose.Schema(
  {
    item: { type: mongoose.Schema.Types.ObjectId, ref: 'Item', required: true },
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', index: true },
    pickupDeadline: { type: Date },
    extensionStatus: {
      type: String,
      enum: ['none', 'requested', 'approved', 'rejected'],
      default: 'none',
    },
    extensionRequestedDueDate: { type: Date },
    borrower: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: {
      type: String,
      enum: LOAN_STATUSES,
      default: 'requested',
      required: true,
    },
    statusHistory: { type: [statusHistorySchema], default: [] },
    message: { type: String, trim: true, maxlength: 500 },
    requestedAt: { type: Date },
    approvedAt: { type: Date },
    rejectedAt: { type: Date },
    borrowedAt: { type: Date },
    dueDate: { type: Date },
    returnedAt: { type: Date },
    cancelledAt: { type: Date },
    overdueNotifiedAt: { type: Date },
    dueSoonNotifiedAt: { type: Date },
    depositCents: { type: Number, default: 0 },
    rentalFeeCents: { type: Number, default: 0 },
    amountDueCents: { type: Number, default: 0 },
    paymentStatus: {
      type: String,
      enum: ['not_required', 'unpaid', 'paid', 'refunded', 'partially_refunded'],
      default: 'not_required',
    },
  },
  { timestamps: true },
);

loanSchema.index({ borrower: 1, status: 1 });
loanSchema.index({ owner: 1, status: 1 });
loanSchema.index({ item: 1, status: 1 });

/** At most one active (approved or borrowed) loan per item */
loanSchema.index(
  { item: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ['approved', 'borrowed'] } },
    name: 'unique_active_loan_per_item',
  },
);

loanSchema.index(
  { item: 1, borrower: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'requested' },
    name: 'unique_requested_per_borrower_item',
  },
);

export const Loan = mongoose.model('Loan', loanSchema);