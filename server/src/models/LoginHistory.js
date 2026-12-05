import mongoose from 'mongoose';

const loginHistorySchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    identifier: { type: String, required: true },
    ipAddress: { type: String, default: '' },
    userAgent: { type: String, default: '' },
    deviceLabel: { type: String, default: '' },
    status: { type: String, enum: ['success', 'failed'], required: true },
    reason: { type: String, default: '' },
  },
  { timestamps: true }
);

export const LoginHistory = mongoose.model('LoginHistory', loginHistorySchema);
