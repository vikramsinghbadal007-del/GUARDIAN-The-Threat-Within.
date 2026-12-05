import mongoose from 'mongoose';

const responderSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    organization: { type: String, default: 'GUARDIAN Community Response' },
    badgeNumber: { type: String, default: '' },
    serviceArea: { type: String, default: 'City Central' },
    availabilityStatus: {
      type: String,
      enum: ['available', 'busy', 'off_duty'],
      default: 'available',
    },
    isApproved: { type: Boolean, default: true },
    verifiedByAdminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export const Responder = mongoose.model('Responder', responderSchema);
