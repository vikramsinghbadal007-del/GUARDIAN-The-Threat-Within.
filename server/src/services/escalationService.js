import { Emergency } from '../models/Emergency.js';
import { TrustedContact } from '../models/TrustedContact.js';
import { SafetyTimer } from '../models/SafetyTimer.js';
import { User } from '../models/User.js';
import { UserSettings } from '../models/UserSettings.js';
import { Responder } from '../models/Responder.js';
import {
  createInAppNotification,
  sendEmailMessage,
  sendPushNotification,
  sendSmsMessage,
} from './notificationService.js';
import { recordAudit } from '../utils/audit.js';

export async function dispatchEscalationLevel(emergency, level) {
  const user = await User.findById(emergency.userId);
  if (!user) return emergency;

  const allContacts = await TrustedContact.find({ userId: user._id }).sort({ priority: 1 });
  const eligibleContacts = allContacts.filter(
    (c) => c.notificationsEnabled && c.verificationStatus === 'verified'
  );
  const unverifiedContacts = allContacts.filter(
    (c) => c.notificationsEnabled && c.verificationStatus !== 'verified'
  );

  if (level === 1 && unverifiedContacts.length > 0) {
    for (const uc of unverifiedContacts) {
      emergency.notificationAttempts.push({
        contactId: uc._id,
        contactName: uc.name,
        priorityLevel: uc.priority,
        channel: 'sms',
        status: 'skipped_unverified',
        detail: 'Blocked: unverified contact cannot receive sensitive location data.',
        attemptedAt: new Date(),
      });
    }
  }

  const maxPriority = eligibleContacts.reduce((m, c) => Math.max(m, c.priority), 1);
  emergency.maxEscalationLevel = Math.max(maxPriority, 1);

  const targetContacts = eligibleContacts.filter((c) => c.priority === level);
  const coords = emergency.latestLocation?.lat
    ? `${emergency.latestLocation.lat.toFixed(5)}, ${emergency.latestLocation.lng.toFixed(5)}`
    : 'Location unavailable';
  const mapsLink = emergency.latestLocation?.lat
    ? `https://www.google.com/maps?q=${emergency.latestLocation.lat},${emergency.latestLocation.lng}`
    : 'No coordinates captured';

  let anyExternalDelivered = false;
  let anyAttemptMade = false;

  for (const contact of targetContacts) {
    anyAttemptMade = true;
    if (!emergency.authorizedContactIds.some((id) => String(id) === String(contact._id))) {
      emergency.authorizedContactIds.push(contact._id);
    }

    const alertText = `GUARDIAN SOS [${emergency.incidentCode}] from ${user.fullName}: ${emergency.message} Location: ${coords} (${mapsLink})`;

    const smsRes = await sendSmsMessage({ to: contact.mobile, body: alertText });
    emergency.notificationAttempts.push({
      contactId: contact._id,
      contactName: contact.name,
      priorityLevel: contact.priority,
      channel: 'sms',
      status: smsRes.status,
      detail: smsRes.detail,
      attemptedAt: new Date(),
    });
    if (smsRes.status === 'delivered') anyExternalDelivered = true;

    if (contact.email) {
      const emailRes = await sendEmailMessage({
        to: contact.email,
        subject: `GUARDIAN Emergency Alert [${emergency.incidentCode}]`,
        text: alertText,
      });
      emergency.notificationAttempts.push({
        contactId: contact._id,
        contactName: contact.name,
        priorityLevel: contact.priority,
        channel: 'email',
        status: emailRes.status,
        detail: emailRes.detail,
        attemptedAt: new Date(),
      });
      if (emailRes.status === 'delivered') anyExternalDelivered = true;
    }

    const linkedUser = contact.linkedUserId
      ? await User.findById(contact.linkedUserId)
      : await User.findOne({
          $or: [
            ...(contact.email ? [{ email: contact.email.toLowerCase() }] : []),
            { mobile: contact.mobile },
          ],
        });

    if (linkedUser) {
      if (!contact.linkedUserId) {
        contact.linkedUserId = linkedUser._id;
        await contact.save();
      }
      if (!emergency.assignedResponderIds.some((id) => String(id) === String(linkedUser._id))) {
        emergency.assignedResponderIds.push(linkedUser._id);
      }

      await createInAppNotification({
        userId: linkedUser._id,
        incidentId: emergency._id,
        incidentCode: emergency.incidentCode,
        type: level > 1 ? 'escalation_update' : 'alert_delivery',
        title: `SOS Alert from ${user.fullName} (Priority ${level})`,
        message: `${emergency.message} Location: ${coords}`,
        channel: 'in_app',
        deliveryStatus: 'delivered',
        deliveryDetail: 'Delivered to contact GUARDIAN inbox',
        metadata: { incidentCode: emergency.incidentCode, mapsLink },
      });

      emergency.notificationAttempts.push({
        contactId: contact._id,
        contactName: contact.name,
        priorityLevel: contact.priority,
        channel: 'in_app',
        status: 'delivered',
        detail: 'Delivered to contact GUARDIAN account',
        attemptedAt: new Date(),
      });
      anyExternalDelivered = true;

      if (linkedUser.fcmTokens?.length) {
        const pushRes = await sendPushNotification({
          tokens: linkedUser.fcmTokens,
          title: `GUARDIAN SOS [${emergency.incidentCode}]`,
          body: `${user.fullName} needs assistance. Tap to respond.`,
          data: { incidentId: String(emergency._id), incidentCode: emergency.incidentCode },
        });
        emergency.notificationAttempts.push({
          contactId: contact._id,
          contactName: contact.name,
          priorityLevel: contact.priority,
          channel: 'push',
          status: pushRes.status,
          detail: pushRes.detail,
          attemptedAt: new Date(),
        });
      }
    }
  }

  if (level >= 2 || targetContacts.length === 0) {
    const activeResponders = await Responder.find({ isApproved: true, availabilityStatus: 'available' });
    for (const resp of activeResponders) {
      if (!emergency.assignedResponderIds.some((id) => String(id) === String(resp.userId))) {
        emergency.assignedResponderIds.push(resp.userId);
      }
      await createInAppNotification({
        userId: resp.userId,
        incidentId: emergency._id,
        incidentCode: emergency.incidentCode,
        type: 'escalation_update',
        title: `Responder Dispatch [${emergency.incidentCode}]`,
        message: `${user.fullName} SOS at escalation level ${level}. Location: ${coords}`,
        channel: 'in_app',
        deliveryStatus: 'delivered',
        deliveryDetail: 'Dispatched to authorized responder queue',
        metadata: { incidentCode: emergency.incidentCode, mapsLink },
      });
      anyAttemptMade = true;
    }
  }

  if (level > 1) {
    emergency.status = 'escalated';
    emergency.timeline.push({
      event: 'escalation_initiated',
      description: `Escalated to Level ${level}. Attempted notification for ${targetContacts.length} priority-${level} verified contact(s).`,
      actorName: 'Escalation Engine',
      level,
      timestamp: new Date(),
    });
  } else {
    emergency.status = anyExternalDelivered ? 'notification_delivered' : 'notification_pending';
    emergency.timeline.push({
      event: anyExternalDelivered ? 'notification_delivered' : 'notification_pending',
      description:
        eligibleContacts.length === 0
          ? 'No verified trusted contacts configured. Incident recorded; use manual emergency fallback (112) or verify contacts.'
          : anyExternalDelivered
          ? `Notification dispatched for Level 1 (${targetContacts.length} verified contact(s)). Awaiting acknowledgement.`
          : `External SMS/Email/Push gateways not configured for Priority 1 contact(s). Stored in-app incident record; manual call/share recommended.`,
      actorName: 'Notification Pipeline',
      level: 1,
      timestamp: new Date(),
    });
  }

  await createInAppNotification({
    userId: user._id,
    incidentId: emergency._id,
    incidentCode: emergency.incidentCode,
    type: level > 1 ? 'escalation_update' : 'alert_delivery',
    title:
      level > 1
        ? `Escalation Level ${level} Triggered [${emergency.incidentCode}]`
        : `SOS Alert Status [${emergency.incidentCode}]`,
    message:
      eligibleContacts.length === 0
        ? 'No verified trusted contacts available. Please call 112 or verify a contact.'
        : anyExternalDelivered
        ? `Alert delivered to ${targetContacts.map((c) => c.name).join(', ') || 'authorized responders'}. Awaiting acknowledgement.`
        : `External SMS/Push providers are not configured. Use direct Call / Share Link fallback for ${targetContacts.map((c) => c.name).join(', ')}.`,
    channel: 'in_app',
    deliveryStatus: anyExternalDelivered ? 'delivered' : 'not_configured',
    deliveryDetail: anyAttemptMade
      ? 'Check incident timeline for per-channel delivery results.'
      : 'No verified contacts at this priority level.',
  });

  const hasNextLevel =
    eligibleContacts.some((c) => c.priority > level) || level < 3;
  if (hasNextLevel && !['acknowledged', 'resolved', 'cancelled'].includes(emergency.status)) {
    const waitMins = emergency.escalationWaitMinutes || 2;
    emergency.nextEscalationAt = new Date(Date.now() + waitMins * 60 * 1000);
  } else {
    emergency.nextEscalationAt = null;
  }

  await emergency.save();
  return emergency;
}

let schedulerInterval = null;

export function startBackgroundSchedulers() {
  if (schedulerInterval) return;

  schedulerInterval = setInterval(async () => {
    const now = new Date();
    try {
      const dueIncidents = await Emergency.find({
        status: { $in: ['activated', 'location_captured', 'notification_pending', 'notification_delivered', 'escalated'] },
        nextEscalationAt: { $ne: null, $lte: now },
      });

      for (const incident of dueIncidents) {
        const nextLevel = incident.currentEscalationLevel + 1;
        incident.currentEscalationLevel = nextLevel;
        await dispatchEscalationLevel(incident, nextLevel);
        await recordAudit({
          actorRole: 'system',
          targetUserId: incident.userId,
          incidentId: incident._id,
          action: 'EMERGENCY_ESCALATED',
          resource: 'Emergency',
          details: { incidentCode: incident.incidentCode, newLevel: nextLevel },
        });
      }

      const expiredTimers = await SafetyTimer.find({
        status: 'active',
        expiresAt: { $lte: now },
      });

      for (const timer of expiredTimers) {
        timer.status = 'missed';
        timer.missedHandledAt = now;
        await timer.save();

        const user = await User.findById(timer.userId);
        const settings = await UserSettings.findOne({ userId: timer.userId });
        if (!user) continue;

        const notifyEnabled = settings?.notificationSettings?.safetyTimerReminders !== false;
        if (notifyEnabled) {
          await createInAppNotification({
            userId: user._id,
            type: 'missed_checkin',
            title: 'Missed Safety Check-In',
            message: `Your check-in timer for "${timer.destination}" passed at ${timer.expiresAt.toLocaleTimeString()}. Please confirm "I'M SAFE" or extend your timer.`,
            channel: 'in_app',
            deliveryStatus: 'delivered',
            deliveryDetail: 'Timer deadline reached without check-in confirmation.',
            metadata: { timerId: String(timer._id), destination: timer.destination },
          });
        }

        const verifiedContacts = await TrustedContact.find({
          userId: user._id,
          notificationsEnabled: true,
          verificationStatus: 'verified',
        }).sort({ priority: 1 });

        for (const contact of verifiedContacts.slice(0, 2)) {
          const msg = `GUARDIAN Check-In Notice: ${user.fullName} missed a scheduled safety check-in for "${timer.destination}". They have not confirmed arrival yet; please check in with them.`;
          await sendSmsMessage({ to: contact.mobile, body: msg });
          if (contact.linkedUserId) {
            await createInAppNotification({
              userId: contact.linkedUserId,
              type: 'missed_checkin',
              title: `Missed Check-In Notice: ${user.fullName}`,
              message: msg,
              channel: 'in_app',
              deliveryStatus: 'delivered',
              deliveryDetail: 'Sent to trusted contact GUARDIAN account',
            });
          }
        }

        await recordAudit({
          actorRole: 'system',
          targetUserId: user._id,
          action: 'SAFETY_TIMER_MISSED',
          resource: 'SafetyTimer',
          details: { timerId: timer._id, destination: timer.destination },
        });
      }

      const expiredShares = await User.find({
        'locationSharing.active': true,
        'locationSharing.expiresAt': { $ne: null, $lte: now },
      });
      for (const u of expiredShares) {
        u.locationSharing.active = false;
        u.locationSharing.shareToken = '';
        await u.save();
        await createInAppNotification({
          userId: u._id,
          type: 'location_sharing_stopped',
          title: 'Location Sharing Ended',
          message: 'Your configured location sharing window expired and has been automatically stopped.',
          channel: 'in_app',
          deliveryStatus: 'delivered',
        });
      }
    } catch (err) {
      console.error('[Scheduler] Background worker error:', err.message);
    }
  }, 5000);
}

export function stopBackgroundSchedulers() {
  if (schedulerInterval) {
    clearInterval(schedulerInterval);
    schedulerInterval = null;
  }
}
