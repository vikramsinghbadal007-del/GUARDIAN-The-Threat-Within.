import mongoose from 'mongoose';

const locationHistorySchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    incidentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Emergency', default: null, index: true },
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    accuracy: { type: Number, default: null },
    source: { type: String, enum: ['gps', 'fallback', 'manual'], default: 'gps' },
    expiresAt: { type: Date, index: { expireAfterSeconds: 0 } },
  },
  { timestamps: true }
);

export const LocationHistory = mongoose.model('LocationHistory', locationHistorySchema);
