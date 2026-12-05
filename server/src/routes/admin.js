import express from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User } from '../models/User.js';
import { Responder } from '../models/Responder.js';
import { Emergency } from '../models/Emergency.js';
import { SafetyTimer } from '../models/SafetyTimer.js';
import { AuditLog } from '../models/AuditLog.js';
import { UserSettings } from '../models/UserSettings.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { getDbConnectionInfo } from '../config/db.js';
import { getProviderCapabilities } from '../services/notificationService.js';
import { recordAudit } from '../utils/audit.js';

const router = express.Router();
router.use(authenticate, requireRole('admin'));

router.get('/overview', async (req, res) => {
  // Never exposes private user GPS coordinates to admins
  const [
    totalUsers,
    activeUsers,
    totalResponders,
    totalIncidents,
    activeIncidents,
    resolvedIncidents,
    escalatedIncidents,
    totalTimers,
    missedTimers,
  ] = await Promise.all([
    User.countDocuments({ role: 'user' }),
    User.countDocuments({ role: 'user', isActive: true }),
    Responder.countDocuments({}),
    Emergency.countDocuments({}),
    Emergency.countDocuments({ status: { $nin: ['resolved', 'cancelled'] } }),
    Emergency.countDocuments({ status: 'resolved' }),
    Emergency.countDocuments({ status: 'escalated' }),
    SafetyTimer.countDocuments({}),
    SafetyTimer.countDocuments({ status: 'missed' }),
  ]);

  await recordAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: 'ADMIN_VIEWED_OVERVIEW',
    resource: 'SystemOverview',
    req,
  });

  res.json({
    users: { total: totalUsers, active: activeUsers },
    responders: { total: totalResponders },
    incidents: {
      total: totalIncidents,
      active: activeIncidents,
      resolved: resolvedIncidents,
      escalated: escalatedIncidents,
    },
    timers: { total: totalTimers, missed: missedTimers },
  });
});

router.get('/responders', async (req, res) => {
  const responders = await Responder.find({})
    .populate('userId', 'fullName email mobile isActive createdAt')
    .sort({ createdAt: -1 });
  res.json({ responders });
});

const createResponderSchema = z.object({
  fullName: z.string().trim().min(2),
  email: z.string().trim().email(),
  mobile: z.string().trim().regex(/^\+?[0-9]{10,15}$/),
  password: z.string().min(8),
  organization: z.string().trim().min(2),
  badgeNumber: z.string().trim().optional().default(''),
  serviceArea: z.string().trim().min(2),
});

router.post('/responders', validateBody(createResponderSchema), async (req, res) => {
  const data = req.validated;
  const existing = await User.findOne({
    $or: [{ email: data.email.toLowerCase() }, { mobile: data.mobile }],
  });
  if (existing) {
    return res.status(409).json({ error: 'User with that email or mobile already exists.' });
  }

  const passwordHash = await bcrypt.hash(data.password, 12);
  const user = await User.create({
    fullName: data.fullName,
    email: data.email.toLowerCase(),
    mobile: data.mobile,
    passwordHash,
    role: 'responder',
    emailVerified: true,
  });
  await UserSettings.create({ userId: user._id });

  const responder = await Responder.create({
    userId: user._id,
    organization: data.organization,
    badgeNumber: data.badgeNumber,
    serviceArea: data.serviceArea,
    isApproved: true,
    verifiedByAdminId: req.user._id,
  });

  await recordAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    targetUserId: user._id,
    action: 'ADMIN_CREATED_RESPONDER',
    resource: 'Responder',
    details: { organization: data.organization, serviceArea: data.serviceArea },
    req,
  });

  const populated = await Responder.findById(responder._id).populate(
    'userId',
    'fullName email mobile isActive'
  );
  res.status(201).json({ responder: populated });
});

router.patch('/responders/:id', async (req, res) => {
  const responder = await Responder.findById(req.params.id);
  if (!responder) return res.status(404).json({ error: 'Responder not found.' });

  if (typeof req.body.isApproved === 'boolean') {
    responder.isApproved = req.body.isApproved;
  }
  if (req.body.availabilityStatus) {
    responder.availabilityStatus = req.body.availabilityStatus;
  }
  await responder.save();

  await recordAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    targetUserId: responder.userId,
    action: 'ADMIN_UPDATED_RESPONDER',
    resource: 'Responder',
    details: { isApproved: responder.isApproved },
    req,
  });

  const populated = await Responder.findById(responder._id).populate(
    'userId',
    'fullName email mobile isActive'
  );
  res.json({ responder: populated });
});

router.get('/audit-logs', async (req, res) => {
  const logs = await AuditLog.find({})
    .populate('actorId', 'fullName email role')
    .sort({ createdAt: -1 })
    .limit(100);
  res.json({ logs });
});

router.get('/health', async (req, res) => {
  const mem = process.memoryUsage();
  res.json({
    status: 'healthy',
    uptimeSeconds: Math.round(process.uptime()),
    memoryMb: Math.round(mem.rss / 1024 / 1024),
    database: getDbConnectionInfo(),
    providers: getProviderCapabilities(),
    timestamp: new Date().toISOString(),
  });
});

export default router;
