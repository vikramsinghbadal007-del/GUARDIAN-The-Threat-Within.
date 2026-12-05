import express from 'express';
import crypto from 'crypto';
import { LocationHistory } from '../models/LocationHistory.js';
import { UserSettings } from '../models/UserSettings.js';
import { authenticate } from '../middleware/auth.js';
import { findNearbySafePlaces } from '../services/placesService.js';
import { createInAppNotification } from '../services/notificationService.js';
import { recordAudit } from '../utils/audit.js';

const router = express.Router();
router.use(authenticate);

router.post('/update', async (req, res) => {
  const { lat, lng, accuracy = null, source = 'gps' } = req.body;
  if (typeof lat !== 'number' || typeof lng !== 'number') {
    return res.status(400).json({ error: 'Valid numeric lat and lng are required.' });
  }

  const settings = await UserSettings.findOne({ userId: req.user._id });
  if (settings?.privacySettings?.locationSharingEnabled === false) {
    return res.status(403).json({
      error: 'Location sharing is currently disabled in your Privacy Settings.',
    });
  }

  const now = new Date();
  req.user.lastKnownLocation = { lat, lng, accuracy, updatedAt: now };
  await req.user.save();

  const retentionDays = settings?.privacySettings?.locationRetentionDays || 30;
  const entry = await LocationHistory.create({
    userId: req.user._id,
    lat,
    lng,
    accuracy,
    source,
    expiresAt: new Date(Date.now() + retentionDays * 24 * 60 * 60 * 1000),
  });

  res.json({ lastKnownLocation: req.user.lastKnownLocation, entry });
});

router.post('/share/start', async (req, res) => {
  const settings = await UserSettings.findOne({ userId: req.user._id });
  if (settings?.privacySettings?.locationSharingEnabled === false) {
    return res.status(403).json({
      error: 'Location sharing is disabled in your Privacy Settings. Enable it first.',
    });
  }

  const durationMinutes =
    Number(req.body?.durationMinutes) ||
    settings?.emergencyPreferences?.locationSharingDurationMinutes ||
    60;
  const now = new Date();
  const expiresAt = new Date(Date.now() + durationMinutes * 60 * 1000);

  req.user.locationSharing = {
    active: true,
    startedAt: now,
    expiresAt,
    shareToken: crypto.randomBytes(16).toString('hex'),
    incidentId: null,
  };
  await req.user.save();

  if (settings?.notificationSettings?.locationSharingAlerts !== false) {
    await createInAppNotification({
      userId: req.user._id,
      type: 'location_sharing_started',
      title: 'Location Sharing Started',
      message: `Live location sharing enabled for ${durationMinutes} minutes.`,
      channel: 'in_app',
      deliveryStatus: 'delivered',
    });
  }

  await recordAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: 'LOCATION_SHARING_STARTED',
    resource: 'User',
    details: { durationMinutes },
    req,
  });

  res.json({ locationSharing: req.user.locationSharing });
});

router.post('/share/stop', async (req, res) => {
  req.user.locationSharing = {
    active: false,
    startedAt: req.user.locationSharing?.startedAt || null,
    expiresAt: new Date(),
    shareToken: '',
    incidentId: null,
  };
  await req.user.save();

  const settings = await UserSettings.findOne({ userId: req.user._id });
  if (settings?.notificationSettings?.locationSharingAlerts !== false) {
    await createInAppNotification({
      userId: req.user._id,
      type: 'location_sharing_stopped',
      title: 'Location Sharing Stopped',
      message: 'You have stopped sharing your live location.',
      channel: 'in_app',
      deliveryStatus: 'delivered',
    });
  }

  await recordAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: 'LOCATION_SHARING_STOPPED',
    resource: 'User',
    req,
  });

  res.json({ locationSharing: req.user.locationSharing });
});

router.get('/history', async (req, res) => {
  const history = await LocationHistory.find({ userId: req.user._id })
    .sort({ createdAt: -1 })
    .limit(50);
  res.json({ history });
});

router.get('/nearby', async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const category = String(req.query.category || 'all');
  const radius = Number(req.query.radius || 4000);

  if (Number.isNaN(lat) || Number.isNaN(lng)) {
    return res.status(400).json({ error: 'Valid lat and lng query parameters are required.' });
  }

  const result = await findNearbySafePlaces({ lat, lng, category, radius });
  res.json(result);
});

export default router;
