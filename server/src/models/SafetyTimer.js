import mongoose from 'mongoose';

const safetyTimerSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    destination: { type: String, required: true, trim: true, maxlength: 200 },
    expectedArrivalTime: { type: String, default: '' },
    durationMinutes: { type: Number, required: true, min: 1, max: 1440 },
    startedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true, index: true },
    extendedCount: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['active', 'safe_confirmed', 'missed', 'cancelled'],
      default: 'active',
      index: true,
    },
    confirmedSafeAt: { type: Date, default: null },
    missedHandledAt: { type: Date, default: null },
    notes: { type: String, default: '', maxlength: 300 },
  },
  { timestamps: true }
);

export const SafetyTimer = mongoose.model('SafetyTimer', safetyTimerSchema);
