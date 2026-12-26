import mongoose from 'mongoose';

const idempotencySchema = new mongoose.Schema(
  {
    key: { type: String, required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    method: { type: String, required: true },
    path: { type: String, required: true },
    statusCode: { type: Number, required: true },
    body: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { timestamps: true },
);

idempotencySchema.index({ key: 1, user: 1, method: 1, path: 1 }, { unique: true });
idempotencySchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 });

export const IdempotencyKey = mongoose.model('IdempotencyKey', idempotencySchema);
