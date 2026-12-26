import mongoose from 'mongoose';

const disputeSchema = new mongoose.Schema(
  {
    loan: { type: mongoose.Schema.Types.ObjectId, ref: 'Loan', required: true },
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization' },
    openedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reason: { type: String, required: true, trim: true, maxlength: 2000 },
    status: { type: String, enum: ['open', 'resolved'], default: 'open' },
    resolution: { type: String, trim: true, maxlength: 2000 },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

disputeSchema.index({ loan: 1, status: 1 });

export const Dispute = mongoose.model('Dispute', disputeSchema);
