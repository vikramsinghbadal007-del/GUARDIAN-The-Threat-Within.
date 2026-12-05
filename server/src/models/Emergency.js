import mongoose from 'mongoose';

const notificationAttemptSchema = new mongoose.Schema(
  {
    contactId: { type: mongoose.Schema.Types.ObjectId, ref: 'TrustedContact', default: null },
    contactName: { type: String, default: '' },
    priorityLevel: { type: Number, default: 1 },
    channel: { type: String, enum: ['in_app', 'sms', 'push', 'email'], required: true },
    status: {
      type: String,
      enum: ['delivered', 'pending', 'not_configured', 'failed', 'skipped_unverified'],
      required: true,
    },
    detail: { type: String, default: '' },
    attemptedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const timelineEventSchema = new mongoose.Schema(
  {
    event: { type: String, required: true },
    description: { type: String, required: true },
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    actorName: { type: String, default: 'System' },
    level: { type: Number, default: 1 },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const emergencySchema = new mongoose.Schema(
  {
    incidentCode: { type: String, required: true, unique: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    status: {
      type: String,
      enum: [
        'activated',
        'location_captured',
        'notification_pending',
        'notification_delivered',
        'acknowledged',
        'escalated',
        'resolved',
        'cancelled',
      ],
      default: 'activated',
      index: true,
    },
    activationMethod: {
      type: String,
      enum: ['button', 'long_press', 'tap_sequence', 'timer_escalation'],
      default: 'button',
    },
    message: { type: String, default: 'SOS activated. Immediate assistance requested.' },
    initialLocation: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
      accuracy: { type: Number, default: null },
      address: { type: String, default: '' },
      source: { type: String, enum: ['gps', 'fallback', 'unavailable'], default: 'unavailable' },
      capturedAt: { type: Date, default: Date.now },
    },
    latestLocation: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
      accuracy: { type: Number, default: null },
      address: { type: String, default: '' },
      updatedAt: { type: Date, default: Date.now },
    },
    currentEscalationLevel: { type: Number, default: 1 },
    maxEscalationLevel: { type: Number, default: 1 },
    escalationWaitMinutes: { type: Number, default: 2 },
    nextEscalationAt: { type: Date, default: null, index: true },
    assignedResponderIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    authorizedContactIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'TrustedContact' }],
    notificationAttempts: [notificationAttemptSchema],
    timeline: [timelineEventSchema],
    resolvedAt: { type: Date, default: null },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    resolutionNotes: { type: String, default: '' },
  },
  { timestamps: true }
);

export const Emergency = mongoose.model('Emergency', emergencySchema);
