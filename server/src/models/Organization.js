import mongoose from 'mongoose';

const organizationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    emailDomains: [{ type: String, lowercase: true, trim: true }],
    status: { type: String, enum: ['active', 'suspended'], default: 'active' },
    settings: {
      defaultLoanDays: { type: Number, default: 14 },
      pickupDeadlineDays: { type: Number, default: 3 },
    },
  },
  { timestamps: true },
);

export const Organization = mongoose.model('Organization', organizationSchema);
