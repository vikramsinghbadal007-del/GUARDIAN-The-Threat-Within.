import express from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User } from '../models/User.js';
import { UserSettings } from '../models/UserSettings.js';
import { Session } from '../models/Session.js';
import { LoginHistory } from '../models/LoginHistory.js';
import { TrustedContact } from '../models/TrustedContact.js';
import { Emergency } from '../models/Emergency.js';
import { SafetyTimer } from '../models/SafetyTimer.js';
import { LocationHistory } from '../models/LocationHistory.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { clearAuthCookie } from '../utils/authTokens.js';
import { createInAppNotification } from '../services/notificationService.js';
import { recordAudit } from '../utils/audit.js';

const router = express.Router();
router.use(authenticate);

const personalSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  mobile: z.string().trim().regex(/^\+?[0-9]{10,15}$/),
  dateOfBirth: z.string().max(30).optional().default(''),
  address: z.string().max(300).optional().default(''),
  avatarUrl: z.string().max(1_500_000).optional(),
  emergencyMedicalInfo: z
    .object({
      bloodGroup: z.string().max(20).optional().default(''),
      allergies: z.string().max(250).optional().default(''),
      conditions: z.string().max(250).optional().default(''),
      emergencyNotes: z.string().max(400).optional().default(''),
    })
    .optional(),
});

router.get('/', async (req, res) => {
  const [settings, sessions, loginHistory] = await Promise.all([
    UserSettings.findOne({ userId: req.user._id }),
    Session.find({ userId: req.user._id, revokedAt: null, expiresAt: { $gt: new Date() } }).sort({
      lastActiveAt: -1,
    }),
    LoginHistory.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(15),
  ]);

  res.json({
    user: {
      id: req.user._id,
      fullName: req.user.fullName,
      email: req.user.email,
      mobile: req.user.mobile,
      role: req.user.role,
      avatarUrl: req.user.avatarUrl,
      dateOfBirth: req.user.dateOfBirth,
      address: req.user.address,
      emergencyMedicalInfo: req.user.emergencyMedicalInfo,
      emailVerified: req.user.emailVerified,
      createdAt: req.user.createdAt,
    },
    settings,
    sessions,
    loginHistory,
    currentSessionId: req.session.tokenId,
  });
});

router.put('/personal', validateBody(personalSchema), async (req, res) => {
  try {
    const data = req.validated;
    const normalizedEmail = data.email.toLowerCase();

    const conflict = await User.findOne({
      _id: { $ne: req.user._id },
      $or: [{ email: normalizedEmail }, { mobile: data.mobile }],
    });
    if (conflict) {
      return res.status(409).json({
        error: 'Email or mobile number is already used by another account.',
      });
    }

    if (normalizedEmail !== req.user.email) {
      req.user.emailVerified = false;
    }

    req.user.fullName = data.fullName;
    req.user.email = normalizedEmail;
    req.user.mobile = data.mobile;
    req.user.dateOfBirth = data.dateOfBirth;
    req.user.address = data.address;
    if (typeof data.avatarUrl === 'string') {
      req.user.avatarUrl = data.avatarUrl;
    }
    if (data.emergencyMedicalInfo) {
      req.user.emergencyMedicalInfo = data.emergencyMedicalInfo;
    }
    await req.user.save();

    await recordAudit({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'PROFILE_UPDATED',
      resource: 'User',
      req,
    });

    res.json({
      user: {
        id: req.user._id,
        fullName: req.user.fullName,
        email: req.user.email,
        mobile: req.user.mobile,
        role: req.user.role,
        avatarUrl: req.user.avatarUrl,
        dateOfBirth: req.user.dateOfBirth,
        address: req.user.address,
        emergencyMedicalInfo: req.user.emergencyMedicalInfo,
        emailVerified: req.user.emailVerified,
      },
    });
  } catch (err) {
    res.status(500).json({ error: 'Unable to update profile.' });
  }
});

router.put('/password', async (req, res) => {
  const schema = z
    .object({
      currentPassword: z.string().min(1),
      newPassword: z
        .string()
        .min(8, 'New password must be at least 8 characters')
        .regex(/[A-Z]/, 'Must include an uppercase letter')
        .regex(/[0-9]/, 'Must include a number'),
      confirmNewPassword: z.string(),
    })
    .refine((d) => d.newPassword === d.confirmNewPassword, {
      message: 'New passwords do not match',
      path: ['confirmNewPassword'],
    });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password input' });
  }

  const user = await User.findById(req.user._id).select('+passwordHash');
  const match = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash);
  if (!match) {
    return res.status(401).json({ error: 'Current password is incorrect.' });
  }

  user.passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
  await user.save();

  await createInAppNotification({
    userId: req.user._id,
    type: 'security_alert',
    title: 'Password Changed',
    message: 'Your GUARDIAN account password was updated.',
    channel: 'in_app',
    deliveryStatus: 'delivered',
  });

  await recordAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: 'PASSWORD_CHANGED',
    resource: 'User',
    req,
  });

  res.json({ message: 'Password updated successfully.' });
});

router.put('/settings', async (req, res) => {
  let settings = await UserSettings.findOne({ userId: req.user._id });
  if (!settings) {
    settings = await UserSettings.create({ userId: req.user._id });
  }

  const { emergencyPreferences, privacySettings, notificationSettings, appearanceSettings } =
    req.body;

  if (emergencyPreferences) {
    settings.emergencyPreferences = {
      ...settings.emergencyPreferences.toObject(),
      ...emergencyPreferences,
    };
  }
  if (privacySettings) {
    settings.privacySettings = {
      ...settings.privacySettings.toObject(),
      ...privacySettings,
    };
    if (privacySettings.locationSharingEnabled === false && req.user.locationSharing?.active) {
      req.user.locationSharing.active = false;
      await req.user.save();
    }
  }
  if (notificationSettings) {
    settings.notificationSettings = {
      ...settings.notificationSettings.toObject(),
      ...notificationSettings,
    };
  }
  if (appearanceSettings) {
    settings.appearanceSettings = {
      ...settings.appearanceSettings.toObject(),
      ...appearanceSettings,
    };
  }

  await settings.save();

  await recordAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: 'SETTINGS_UPDATED',
    resource: 'UserSettings',
    req,
  });

  res.json({ settings });
});

router.get('/export', async (req, res) => {
  const [settings, contacts, emergencies, timers, locations] = await Promise.all([
    UserSettings.findOne({ userId: req.user._id }),
    TrustedContact.find({ userId: req.user._id }),
    Emergency.find({ userId: req.user._id }),
    SafetyTimer.find({ userId: req.user._id }),
    LocationHistory.find({ userId: req.user._id }).limit(500),
  ]);

  await recordAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: 'DATA_EXPORTED',
    resource: 'User',
    req,
  });

  res.setHeader('Content-Disposition', 'attachment; filename="guardian-personal-data.json"');
  res.json({
    exportedAt: new Date().toISOString(),
    user: {
      fullName: req.user.fullName,
      email: req.user.email,
      mobile: req.user.mobile,
      dateOfBirth: req.user.dateOfBirth,
      address: req.user.address,
      emergencyMedicalInfo: req.user.emergencyMedicalInfo,
    },
    settings,
    trustedContacts: contacts,
    emergencyIncidents: emergencies,
    safetyTimers: timers,
    locationHistory: locations,
  });
});

router.post('/delete-account', async (req, res) => {
  const { password } = req.body;
  if (!password) {
    return res.status(400).json({ error: 'Password confirmation is required to delete account.' });
  }

  const user = await User.findById(req.user._id).select('+passwordHash');
  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    return res.status(401).json({ error: 'Incorrect password.' });
  }

  user.isActive = false;
  user.deletionRequestedAt = new Date();
  user.locationSharing.active = false;
  await user.save();

  await Session.updateMany({ userId: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
  clearAuthCookie(res);

  await recordAudit({
    actorId: user._id,
    actorRole: user.role,
    action: 'ACCOUNT_DELETION_REQUESTED',
    resource: 'User',
    req,
  });

  res.json({ message: 'Your account has been deactivated and scheduled for deletion.' });
});

export default router;
