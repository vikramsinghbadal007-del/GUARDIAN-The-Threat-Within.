import express from 'express';
import crypto from 'crypto';
import { Emergency } from '../models/Emergency.js';
import { LocationHistory } from '../models/LocationHistory.js';
import { UserSettings } from '../models/UserSettings.js';
import { TrustedContact } from '../models/TrustedContact.js';
import { IncidentAcknowledgement } from '../models/IncidentAcknowledgement.js';
import { authenticate } from '../middleware/auth.js';
import { dispatchEscalationLevel } from '../services/escalationService.js';
import { createInAppNotification } from '../services/notificationService.js';
import { recordAudit } from '../utils/audit.js';

const router = express.Router();
router.use(authenticate);

function generateIncidentCode() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `GRD-${datePart}-${rand}`;
}

router.post('/activate', async (req, res) => {
  try {
    const {
      lat = null,
      lng = null,
      accuracy = null,
      locationSource = 'unavailable',
      activationMethod = 'button',
      customMessage = '',
    } = req.body;

    const settings = await UserSettings.findOne({ userId: req.user._id });
    const escalationWaitMinutes = settings?.emergencyPreferences?.escalationWaitMinutes || 2;
    const message =
      customMessage?.trim() ||
      settings?.emergencyPreferences?.emergencyMessage ||
      'SOS activated. Immediate assistance requested.';

    let resolvedLat = typeof lat === 'number' ? lat : null;
    let resolvedLng = typeof lng === 'number' ? lng : null;
    let resolvedAcc = typeof accuracy === 'number' ? accuracy : null;
    let source = resolvedLat !== null && resolvedLng !== null ? locationSource : 'unavailable';

    // Last-known location fallback if browser GPS wasn't provided at activation moment
    if (resolvedLat === null && req.user.lastKnownLocation?.lat != null) {
      resolvedLat = req.user.lastKnownLocation.lat;
      resolvedLng = req.user.lastKnownLocation.lng;
      resolvedAcc = req.user.lastKnownLocation.accuracy || null;
      source = 'fallback';
    }

    const now = new Date();
    const emergency = await Emergency.create({
      incidentCode: generateIncidentCode(),
      userId: req.user._id,
      status: resolvedLat !== null ? 'location_captured' : 'activated',
      activationMethod,
      message,
      initialLocation: {
        lat: resolvedLat,
        lng: resolvedLng,
        accuracy: resolvedAcc,
        source,
        capturedAt: now,
      },
      latestLocation: {
        lat: resolvedLat,
        lng: resolvedLng,
        accuracy: resolvedAcc,
        updatedAt: now,
      },
      currentEscalationLevel: 1,
      escalationWaitMinutes,
      timeline: [
        {
          event: 'sos_activated',
          description: `SOS activated via ${activationMethod.replace('_', ' ')}.`,
          actorId: req.user._id,
          actorName: req.user.fullName,
          level: 1,
          timestamp: now,
        },
        ...(resolvedLat !== null
          ? [
              {
                event: 'location_captured',
                description: `Coordinates captured (${resolvedLat.toFixed(5)}, ${resolvedLng.toFixed(5)}) via ${source}.`,
                actorId: req.user._id,
                actorName: req.user.fullName,
                level: 1,
                timestamp: now,
              },
            ]
          : []),
      ],
    });

    if (resolvedLat !== null && resolvedLng !== null) {
      const retentionDays = settings?.privacySettings?.locationRetentionDays || 30;
      await LocationHistory.create({
        userId: req.user._id,
        incidentId: emergency._id,
        lat: resolvedLat,
        lng: resolvedLng,
        accuracy: resolvedAcc,
        source: source === 'fallback' ? 'fallback' : 'gps',
        expiresAt: new Date(Date.now() + retentionDays * 24 * 60 * 60 * 1000),
      });
      req.user.lastKnownLocation = {
        lat: resolvedLat,
        lng: resolvedLng,
        accuracy: resolvedAcc,
        updatedAt: now,
      };
    }

    const shareDurationMins = settings?.emergencyPreferences?.locationSharingDurationMinutes || 60;
    req.user.locationSharing = {
      active: true,
      startedAt: now,
      expiresAt: new Date(Date.now() + shareDurationMins * 60 * 1000),
      shareToken: crypto.randomBytes(16).toString('hex'),
      incidentId: emergency._id,
    };
    await req.user.save();

    await createInAppNotification({
      userId: req.user._id,
      incidentId: emergency._id,
      incidentCode: emergency.incidentCode,
      type: 'sos_activation',
      title: `SOS Activated [${emergency.incidentCode}]`,
      message: 'Emergency incident recorded. Dispatching notifications to verified Priority 1 contacts.',
      channel: 'in_app',
      deliveryStatus: 'delivered',
    });

    await dispatchEscalationLevel(emergency, 1);

    await recordAudit({
      actorId: req.user._id,
      actorRole: req.user.role,
      targetUserId: req.user._id,
      incidentId: emergency._id,
      action: 'SOS_ACTIVATED',
      resource: 'Emergency',
      details: { incidentCode: emergency.incidentCode, activationMethod, source },
      req,
    });

    res.status(201).json({ incident: emergency });
  } catch (err) {
    console.error('[SOS Activate Error]', err);
    res.status(500).json({ error: 'Failed to activate emergency SOS.' });
  }
});

router.get('/active', async (req, res) => {
  const activeIncidents = await Emergency.find({
    userId: req.user._id,
    status: { $nin: ['resolved', 'cancelled'] },
  }).sort({ createdAt: -1 });

  const acknowledgements = activeIncidents.length
    ? await IncidentAcknowledgement.find({
        incidentId: { $in: activeIncidents.map((i) => i._id) },
      }).sort({ acknowledgedAt: -1 })
    : [];

  res.json({ incidents: activeIncidents, acknowledgements });
});

router.get('/history', async (req, res) => {
  const { search = '', status = 'all', sort = 'desc' } = req.query;
  const query = { userId: req.user._id };

  if (status && status !== 'all') {
    query.status = status;
  }
  if (search) {
    query.$or = [
      { incidentCode: { $regex: search, $options: 'i' } },
      { message: { $regex: search, $options: 'i' } },
    ];
  }

  const incidents = await Emergency.find(query).sort({
    createdAt: sort === 'asc' ? 1 : -1,
  });

  const acks = await IncidentAcknowledgement.find({
    incidentId: { $in: incidents.map((i) => i._id) },
  });

  res.json({ incidents, acknowledgements: acks });
});

router.get('/:id', async (req, res) => {
  const incident = await Emergency.findById(req.params.id).populate(
    'userId',
    'fullName email mobile emergencyMedicalInfo'
  );
  if (!incident) return res.status(404).json({ error: 'Emergency incident not found.' });

  const isOwner = String(incident.userId._id) === String(req.user._id);
  const isAssignedResponder = incident.assignedResponderIds.some(
    (id) => String(id) === String(req.user._id)
  );
  const isLinkedVerifiedContact = await TrustedContact.exists({
    _id: { $in: incident.authorizedContactIds },
    $or: [
      { linkedUserId: req.user._id },
      { email: req.user.email },
      { mobile: req.user.mobile },
    ],
  });

  if (!isOwner && !isAssignedResponder && !isLinkedVerifiedContact) {
    return res.status(403).json({ error: 'Not authorized to view this incident.' });
  }

  const [locationTrail, acknowledgements] = await Promise.all([
    LocationHistory.find({ incidentId: incident._id }).sort({ createdAt: -1 }).limit(100),
    IncidentAcknowledgement.find({ incidentId: incident._id }).sort({ acknowledgedAt: -1 }),
  ]);

  res.json({ incident, locationTrail, acknowledgements });
});

router.post('/:id/location', async (req, res) => {
  const { lat, lng, accuracy = null } = req.body;
  if (typeof lat !== 'number' || typeof lng !== 'number') {
    return res.status(400).json({ error: 'Valid numeric lat and lng are required.' });
  }

  const incident = await Emergency.findOne({ _id: req.params.id, userId: req.user._id });
  if (!incident) return res.status(404).json({ error: 'Incident not found.' });
  if (['resolved', 'cancelled'].includes(incident.status)) {
    return res.status(400).json({ error: 'Cannot update location on a closed incident.' });
  }

  const now = new Date();
  incident.latestLocation = { lat, lng, accuracy, updatedAt: now };
  await incident.save();

  const settings = await UserSettings.findOne({ userId: req.user._id });
  const retentionDays = settings?.privacySettings?.locationRetentionDays || 30;
  await LocationHistory.create({
    userId: req.user._id,
    incidentId: incident._id,
    lat,
    lng,
    accuracy,
    source: 'gps',
    expiresAt: new Date(Date.now() + retentionDays * 24 * 60 * 60 * 1000),
  });

  req.user.lastKnownLocation = { lat, lng, accuracy, updatedAt: now };
  await req.user.save();

  res.json({ latestLocation: incident.latestLocation });
});

router.post('/:id/escalate', async (req, res) => {
  const incident = await Emergency.findOne({ _id: req.params.id, userId: req.user._id });
  if (!incident) return res.status(404).json({ error: 'Incident not found.' });
  if (['resolved', 'cancelled'].includes(incident.status)) {
    return res.status(400).json({ error: 'Incident is already closed.' });
  }

  incident.currentEscalationLevel += 1;
  await dispatchEscalationLevel(incident, incident.currentEscalationLevel);

  await recordAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    incidentId: incident._id,
    action: 'MANUAL_ESCALATION',
    resource: 'Emergency',
    details: { level: incident.currentEscalationLevel },
    req,
  });

  res.json({ incident });
});

router.post('/:id/cancel', async (req, res) => {
  const incident = await Emergency.findOne({ _id: req.params.id, userId: req.user._id });
  if (!incident) return res.status(404).json({ error: 'Incident not found.' });
  if (['resolved', 'cancelled'].includes(incident.status)) {
    return res.status(400).json({ error: 'Incident is already closed.' });
  }

  const now = new Date();
  incident.status = 'cancelled';
  incident.nextEscalationAt = null;
  incident.resolvedAt = now;
  incident.resolvedBy = req.user._id;
  incident.resolutionNotes = req.body?.notes || 'Cancelled by user as accidental/resolved.';
  incident.timeline.push({
    event: 'incident_cancelled',
    description: 'User cancelled the SOS alert.',
    actorId: req.user._id,
    actorName: req.user.fullName,
    level: incident.currentEscalationLevel,
    timestamp: now,
  });
  await incident.save();

  if (String(req.user.locationSharing?.incidentId) === String(incident._id)) {
    req.user.locationSharing.active = false;
    req.user.locationSharing.incidentId = null;
    await req.user.save();
  }

  res.json({ incident });
});

router.post('/:id/resolve', async (req, res) => {
  const incident = await Emergency.findOne({ _id: req.params.id, userId: req.user._id });
  if (!incident) return res.status(404).json({ error: 'Incident not found.' });

  const now = new Date();
  incident.status = 'resolved';
  incident.nextEscalationAt = null;
  incident.resolvedAt = now;
  incident.resolvedBy = req.user._id;
  incident.resolutionNotes = req.body?.notes || 'Marked resolved by user.';
  incident.timeline.push({
    event: 'emergency_resolved',
    description: `Emergency resolved by ${req.user.fullName}.`,
    actorId: req.user._id,
    actorName: req.user.fullName,
    level: incident.currentEscalationLevel,
    timestamp: now,
  });
  await incident.save();

  if (String(req.user.locationSharing?.incidentId) === String(incident._id)) {
    req.user.locationSharing.active = false;
    req.user.locationSharing.incidentId = null;
    await req.user.save();
  }

  await recordAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    incidentId: incident._id,
    action: 'SOS_RESOLVED',
    resource: 'Emergency',
    req,
  });

  res.json({ incident });
});

export default router;
