import express from 'express';
import { Emergency } from '../models/Emergency.js';
import { TrustedContact } from '../models/TrustedContact.js';
import { IncidentAcknowledgement } from '../models/IncidentAcknowledgement.js';
import { LocationHistory } from '../models/LocationHistory.js';
import { Responder } from '../models/Responder.js';
import { authenticate } from '../middleware/auth.js';
import { createInAppNotification } from '../services/notificationService.js';
import { recordAudit } from '../utils/audit.js';

const router = express.Router();
router.use(authenticate);

async function getAuthorizedIncidentForActor(incidentId, actor) {
  const incident = await Emergency.findById(incidentId).populate(
    'userId',
    'fullName mobile email emergencyMedicalInfo'
  );
  if (!incident) return { error: 404, message: 'Incident not found.' };

  // Find verified trusted contacts matching actor
  const matchingContacts = await TrustedContact.find({
    _id: { $in: incident.authorizedContactIds },
    verificationStatus: 'verified',
    $or: [{ linkedUserId: actor._id }, { email: actor.email }, { mobile: actor.mobile }],
  });

  const isAssigned = incident.assignedResponderIds.some((id) => String(id) === String(actor._id));
  const isApprovedResponder =
    actor.role === 'responder' &&
    Boolean(await Responder.exists({ userId: actor._id, isApproved: true })) &&
    (isAssigned || incident.currentEscalationLevel >= 2 || incident.assignedResponderIds.length === 0);

  if (!isAssigned && matchingContacts.length === 0 && !isApprovedResponder) {
    return { error: 403, message: 'You are not authorized to access this emergency incident.' };
  }

  return {
    incident,
    matchedContact: matchingContacts[0] || null,
    actorType: actor.role === 'responder' ? 'responder' : 'trusted_contact',
  };
}

router.get('/incidents', async (req, res) => {
  // Find verified trusted contacts belonging to other users that link to req.user
  const contactMatches = await TrustedContact.find({
    verificationStatus: 'verified',
    $or: [{ linkedUserId: req.user._id }, { email: req.user.email }, { mobile: req.user.mobile }],
  }).select('_id');

  const contactIds = contactMatches.map((c) => c._id);

  let isApprovedResponder = false;
  let responderProfile = null;
  if (req.user.role === 'responder') {
    responderProfile = await Responder.findOne({ userId: req.user._id });
    isApprovedResponder = Boolean(responderProfile?.isApproved);
  }

  const orClauses = [{ assignedResponderIds: req.user._id }];
  if (contactIds.length > 0) {
    orClauses.push({ authorizedContactIds: { $in: contactIds } });
  }
  if (isApprovedResponder) {
    orClauses.push({
      currentEscalationLevel: { $gte: 2 },
      status: { $nin: ['cancelled'] },
    });
  }

  const incidents = await Emergency.find({
    userId: { $ne: req.user._id },
    $or: orClauses,
  })
    .populate('userId', 'fullName mobile email emergencyMedicalInfo')
    .sort({ createdAt: -1 })
    .limit(50);

  const acknowledgements = await IncidentAcknowledgement.find({
    incidentId: { $in: incidents.map((i) => i._id) },
  }).sort({ acknowledgedAt: -1 });

  res.json({ incidents, acknowledgements, responderProfile });
});

router.get('/incidents/:id/locations', async (req, res) => {
  const auth = await getAuthorizedIncidentForActor(req.params.id, req.user);
  if (auth.error) return res.status(auth.error).json({ error: auth.message });

  const trail = await LocationHistory.find({ incidentId: auth.incident._id })
    .sort({ createdAt: -1 })
    .limit(60);

  res.json({ incident: auth.incident, trail });
});

router.post('/incidents/:id/acknowledge', async (req, res) => {
  const auth = await getAuthorizedIncidentForActor(req.params.id, req.user);
  if (auth.error) return res.status(auth.error).json({ error: auth.message });

  const { incident, matchedContact, actorType } = auth;
  if (['resolved', 'cancelled'].includes(incident.status)) {
    return res.status(400).json({ error: 'Incident is already resolved or cancelled.' });
  }

  const notes = req.body?.notes || 'I am responding and reviewing shared location.';
  const ack = await IncidentAcknowledgement.create({
    incidentId: incident._id,
    responderUserId: req.user._id,
    contactId: matchedContact?._id || null,
    responderName: req.user.fullName,
    responderRole: actorType,
    responseStatus: 'acknowledged',
    notes,
  });

  incident.status = 'acknowledged';
  incident.nextEscalationAt = null;
  incident.timeline.push({
    event: 'contact_acknowledged',
    description: `${req.user.fullName} acknowledged ("I AM RESPONDING"): ${notes}`,
    actorId: req.user._id,
    actorName: req.user.fullName,
    level: incident.currentEscalationLevel,
    timestamp: new Date(),
  });
  await incident.save();

  await createInAppNotification({
    userId: incident.userId._id,
    incidentId: incident._id,
    incidentCode: incident.incidentCode,
    type: 'contact_acknowledgement',
    title: `${req.user.fullName} Is Responding`,
    message: `${req.user.fullName} acknowledged your SOS [${incident.incidentCode}]: "${notes}"`,
    channel: 'in_app',
    deliveryStatus: 'delivered',
  });

  await recordAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    targetUserId: incident.userId._id,
    incidentId: incident._id,
    action: 'INCIDENT_ACKNOWLEDGED',
    resource: 'Emergency',
    details: { notes },
    req,
  });

  res.json({ incident, acknowledgement: ack });
});

router.put('/incidents/:id/status', async (req, res) => {
  const auth = await getAuthorizedIncidentForActor(req.params.id, req.user);
  if (auth.error) return res.status(auth.error).json({ error: auth.message });

  const { responseStatus, notes = '' } = req.body;
  const validStatuses = ['acknowledged', 'en_route', 'on_scene', 'assisting', 'resolved'];
  if (!validStatuses.includes(responseStatus)) {
    return res.status(400).json({ error: 'Invalid responseStatus value.' });
  }

  const { incident, matchedContact, actorType } = auth;
  const ack = await IncidentAcknowledgement.create({
    incidentId: incident._id,
    responderUserId: req.user._id,
    contactId: matchedContact?._id || null,
    responderName: req.user.fullName,
    responderRole: actorType,
    responseStatus,
    notes,
  });

  if (responseStatus === 'resolved') {
    incident.status = 'resolved';
    incident.resolvedAt = new Date();
    incident.resolvedBy = req.user._id;
    incident.resolutionNotes = notes || `Resolved by responder ${req.user.fullName}`;
    incident.nextEscalationAt = null;
  } else if (incident.status !== 'resolved') {
    incident.status = 'acknowledged';
    incident.nextEscalationAt = null;
  }

  incident.timeline.push({
    event: responseStatus === 'resolved' ? 'emergency_resolved' : 'responder_status_update',
    description: `${req.user.fullName} updated status to ${responseStatus.replace('_', ' ')}${notes ? `: ${notes}` : ''}`,
    actorId: req.user._id,
    actorName: req.user.fullName,
    level: incident.currentEscalationLevel,
    timestamp: new Date(),
  });
  await incident.save();

  await createInAppNotification({
    userId: incident.userId._id,
    incidentId: incident._id,
    incidentCode: incident.incidentCode,
    type: 'contact_acknowledgement',
    title: `Responder Update [${incident.incidentCode}]`,
    message: `${req.user.fullName} status: ${responseStatus.replace('_', ' ')}.${notes ? ` Note: ${notes}` : ''}`,
    channel: 'in_app',
    deliveryStatus: 'delivered',
  });

  await recordAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    targetUserId: incident.userId._id,
    incidentId: incident._id,
    action: 'RESPONDER_STATUS_UPDATED',
    resource: 'Emergency',
    details: { responseStatus, notes },
    req,
  });

  res.json({ incident, acknowledgement: ack });
});

router.put('/availability', async (req, res) => {
  if (req.user.role !== 'responder') {
    return res.status(403).json({ error: 'Only registered responders can update availability.' });
  }
  const { availabilityStatus } = req.body;
  if (!['available', 'busy', 'off_duty'].includes(availabilityStatus)) {
    return res.status(400).json({ error: 'Invalid availabilityStatus.' });
  }
  const profile = await Responder.findOneAndUpdate(
    { userId: req.user._id },
    { $set: { availabilityStatus } },
    { new: true }
  );
  res.json({ responderProfile: profile });
});

export default router;
