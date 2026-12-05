import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema(
  {
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    actorRole: { type: String, default: 'system' },
    targetUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    incidentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Emergency', default: null },
    action: { type: String, required: true, index: true },
    resource: { type: String, required: true },
    details: { type: mongoose.Schema.Types.Mixed, default: {} },
    ipAddress: { type: String, default: '' },
    userAgent: { type: String, default: '' },
  },
  { timestamps: true }
);

export const AuditLog = mongoose.model('AuditLog', auditLogSchema);
