import mongoose from 'mongoose';
import { ITEM_CATEGORIES, ITEM_CONDITIONS } from '../config/constants.js';
import { sanitizeImageUrl } from '../utils/itemImage.js';

const itemSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', index: true },
    imageUrls: [{ type: String, trim: true }],
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    category: { type: String, enum: ITEM_CATEGORIES, required: true },
    condition: { type: String, enum: ITEM_CONDITIONS, required: true },
    /** Optional user photo; category illustration shown when absent */
    imageUrl: { type: String, trim: true, default: undefined },
    isListed: { type: Boolean, default: true },
    /** System-managed; false while an approved/borrowed loan is active */
    isAvailable: { type: Boolean, default: true },
    depositCents: { type: Number, default: 0, min: 0 },
    rentalFeeCents: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

itemSchema.index({ owner: 1 });
itemSchema.index({ category: 1, condition: 1 });
itemSchema.index({ title: 'text', description: 'text' });
itemSchema.index({ isListed: 1, isAvailable: 1 });

/** Derived status for API consumers */
itemSchema.virtual('availabilityStatus').get(function availabilityStatus() {
  if (!this.isListed) return 'unlisted';
  if (!this.isAvailable) return 'on_loan';
  return 'available';
});

itemSchema.virtual('depositAmount').get(function depositAmount() {
  return (this.depositCents || 0) / 100;
});

itemSchema.virtual('rentalFee').get(function rentalFee() {
  return (this.rentalFeeCents || 0) / 100;
});

function jsonTransform(_doc, ret) {
  const safe = sanitizeImageUrl(ret.imageUrl);
  if (safe) ret.imageUrl = safe;
  else delete ret.imageUrl;
  return ret;
}

itemSchema.set('toJSON', { virtuals: true, transform: jsonTransform });
itemSchema.set('toObject', { virtuals: true, transform: jsonTransform });

export const Item = mongoose.model('Item', itemSchema);