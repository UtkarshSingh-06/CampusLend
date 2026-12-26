import mongoose from 'mongoose';

const conversationSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true },
    participants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }],
    item: { type: mongoose.Schema.Types.ObjectId, ref: 'Item' },
    loan: { type: mongoose.Schema.Types.ObjectId, ref: 'Loan' },
    lastMessageAt: { type: Date },
  },
  { timestamps: true },
);

conversationSchema.index({ participants: 1, updatedAt: -1 });
conversationSchema.index({ organization: 1, participants: 1 });

export const Conversation = mongoose.model('Conversation', conversationSchema);
