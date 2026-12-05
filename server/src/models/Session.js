import mongoose from 'mongoose';

const sessionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenId: { type: String, required: true, unique: true, index: true },
    userAgent: { type: String, default: 'Unknown device' },
    ipAddress: { type: String, default: '' },
    deviceLabel: { type: String, default: 'Web Browser' },
    rememberMe: { type: Boolean, default: false },
    lastActiveAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const Session = mongoose.model('Session', sessionSchema);
