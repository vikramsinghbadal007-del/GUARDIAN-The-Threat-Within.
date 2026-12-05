import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    incidentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Emergency', default: null, index: true },
    incidentCode: { type: String, default: '' },
    type: {
      type: String,
      enum: [
        'sos_activation',
        'alert_delivery',
        'contact_acknowledgement',
        'escalation_update',
        'timer_reminder',
        'missed_checkin',
        'location_sharing_started',
        'location_sharing_stopped',
        'security_alert',
      ],
      required: true,
    },
    title: { type: String, required: true },
    message: { type: String, required: true },
    channel: { type: String, enum: ['in_app', 'sms', 'push', 'email'], default: 'in_app' },
    deliveryStatus: {
      type: String,
      enum: ['delivered', 'pending', 'not_configured', 'failed'],
      default: 'delivered',
    },
    deliveryDetail: { type: String, default: '' },
    read: { type: Boolean, default: false, index: true },
    readAt: { type: Date, default: null },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export const Notification = mongoose.model('Notification', notificationSchema);
