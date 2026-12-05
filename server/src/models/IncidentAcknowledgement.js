import mongoose from 'mongoose';

const incidentAcknowledgementSchema = new mongoose.Schema(
  {
    incidentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Emergency', required: true, index: true },
    responderUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    contactId: { type: mongoose.Schema.Types.ObjectId, ref: 'TrustedContact', default: null },
    responderName: { type: String, required: true },
    responderRole: {
      type: String,
      enum: ['trusted_contact', 'responder', 'admin'],
      required: true,
    },
    responseStatus: {
      type: String,
      enum: ['acknowledged', 'en_route', 'on_scene', 'assisting', 'resolved'],
      default: 'acknowledged',
    },
    notes: { type: String, default: '', maxlength: 500 },
    acknowledgedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const IncidentAcknowledgement = mongoose.model('IncidentAcknowledgement', incidentAcknowledgementSchema);
