import mongoose from 'mongoose';

const reviewSchema = new mongoose.Schema(
  {
    loan: { type: mongoose.Schema.Types.ObjectId, ref: 'Loan', required: true },
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', index: true },
    reviewer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reviewee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, trim: true, maxlength: 1000 },
  },
  { timestamps: true },
);

reviewSchema.index({ loan: 1, reviewer: 1 }, { unique: true });
reviewSchema.index({ reviewee: 1 });

export const Review = mongoose.model('Review', reviewSchema);