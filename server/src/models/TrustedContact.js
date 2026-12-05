import mongoose from 'mongoose';

const trustedContactSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    mobile: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true, default: '' },
    relationship: { type: String, required: true, trim: true, maxlength: 60 },
    priority: { type: Number, required: true, min: 1, default: 1 },
    notificationsEnabled: { type: Boolean, default: true },
    verificationStatus: {
      type: String,
      enum: ['unverified', 'pending', 'verified'],
      default: 'unverified',
    },
    verificationOtpHash: { type: String, select: false },
    verificationOtpExpires: { type: Date, select: false },
    verificationSentVia: { type: String, default: '' },
    verifiedAt: { type: Date, default: null },
    linkedUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

trustedContactSchema.index({ userId: 1, priority: 1 });

export const TrustedContact = mongoose.model('TrustedContact', trustedContactSchema);
