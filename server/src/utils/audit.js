import { AuditLog } from '../models/AuditLog.js';

export async function recordAudit({
  actorId = null,
  actorRole = 'system',
  targetUserId = null,
  incidentId = null,
  action,
  resource,
  details = {},
  req = null,
}) {
  try {
    await AuditLog.create({
      actorId,
      actorRole,
      targetUserId,
      incidentId,
      action,
      resource,
      details,
      ipAddress: req ? req.ip || req.headers['x-forwarded-for'] || '' : '',
      userAgent: req ? req.headers['user-agent'] || '' : '',
    });
  } catch (err) {
    console.error('[Audit] Failed to record audit log:', err.message);
  }
}
