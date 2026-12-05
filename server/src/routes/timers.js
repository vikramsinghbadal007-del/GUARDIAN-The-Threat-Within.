import express from 'express';
import { z } from 'zod';
import { SafetyTimer } from '../models/SafetyTimer.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { createInAppNotification } from '../services/notificationService.js';
import { recordAudit } from '../utils/audit.js';

const router = express.Router();
router.use(authenticate);

const createTimerSchema = z.object({
  destination: z.string().trim().min(2, 'Destination is required').max(200),
  expectedArrivalTime: z.string().optional().default(''),
  durationMinutes: z.number().int().min(1).max(1440),
  notes: z.string().max(300).optional().default(''),
});

router.get('/', async (req, res) => {
  const timers = await SafetyTimer.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(25);
  res.json({ timers });
});

router.post('/', validateBody(createTimerSchema), async (req, res) => {
  const { destination, expectedArrivalTime, durationMinutes, notes } = req.validated;

  // Cancel any previously active timer for cleanliness or allow replacing
  const activeExisting = await SafetyTimer.findOne({ userId: req.user._id, status: 'active' });
  if (activeExisting) {
    return res.status(409).json({
      error: 'You already have an active safety timer. Confirm safe or cancel it first.',
    });
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + durationMinutes * 60 * 1000);

  const timer = await SafetyTimer.create({
    userId: req.user._id,
    destination,
    expectedArrivalTime,
    durationMinutes,
    startedAt: now,
    expiresAt,
    notes,
    status: 'active',
  });

  await createInAppNotification({
    userId: req.user._id,
    type: 'timer_reminder',
    title: 'Safety Check-In Timer Started',
    message: `Timer set for "${destination}" (${durationMinutes} min). Check in by ${expiresAt.toLocaleTimeString()}.`,
    channel: 'in_app',
    deliveryStatus: 'delivered',
  });

  await recordAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: 'SAFETY_TIMER_STARTED',
    resource: 'SafetyTimer',
    details: { timerId: timer._id, destination, durationMinutes },
    req,
  });

  res.status(201).json({ timer });
});

router.post('/:id/extend', async (req, res) => {
  const extraMinutes = Math.min(Math.max(Number(req.body?.extraMinutes) || 15, 1), 240);
  const timer = await SafetyTimer.findOne({ _id: req.params.id, userId: req.user._id });
  if (!timer) return res.status(404).json({ error: 'Safety timer not found.' });
  if (['safe_confirmed', 'cancelled'].includes(timer.status)) {
    return res.status(400).json({ error: 'Timer is already closed.' });
  }

  const baseTime =
    timer.status === 'missed' || timer.expiresAt < new Date() ? new Date() : timer.expiresAt;
  timer.expiresAt = new Date(baseTime.getTime() + extraMinutes * 60 * 1000);
  timer.durationMinutes += extraMinutes;
  timer.extendedCount += 1;
  timer.status = 'active';
  await timer.save();

  await createInAppNotification({
    userId: req.user._id,
    type: 'timer_reminder',
    title: 'Safety Timer Extended',
    message: `Extended timer for "${timer.destination}" by ${extraMinutes} minutes.`,
    channel: 'in_app',
    deliveryStatus: 'delivered',
  });

  res.json({ timer });
});

router.post('/:id/safe', async (req, res) => {
  const timer = await SafetyTimer.findOne({ _id: req.params.id, userId: req.user._id });
  if (!timer) return res.status(404).json({ error: 'Safety timer not found.' });

  timer.status = 'safe_confirmed';
  timer.confirmedSafeAt = new Date();
  await timer.save();

  await recordAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: 'SAFETY_TIMER_CONFIRMED_SAFE',
    resource: 'SafetyTimer',
    details: { timerId: timer._id },
    req,
  });

  res.json({ timer });
});

router.post('/:id/cancel', async (req, res) => {
  const timer = await SafetyTimer.findOne({ _id: req.params.id, userId: req.user._id });
  if (!timer) return res.status(404).json({ error: 'Safety timer not found.' });

  timer.status = 'cancelled';
  await timer.save();
  res.json({ timer });
});

export default router;
