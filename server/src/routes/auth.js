import express from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { z } from 'zod';
import { User } from '../models/User.js';
import { UserSettings } from '../models/UserSettings.js';
import { Session } from '../models/Session.js';
import { LoginHistory } from '../models/LoginHistory.js';
import { Notification } from '../models/Notification.js';
import { TrustedContact } from '../models/TrustedContact.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import {
  clearAuthCookie,
  generateTokenId,
  parseDeviceLabel,
  setAuthCookie,
  signSessionToken,
} from '../utils/authTokens.js';
import { recordAudit } from '../utils/audit.js';
import {
  createInAppNotification,
  getProviderCapabilities,
  sendEmailMessage,
} from '../services/notificationService.js';

const router = express.Router();

const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
    email: z.string().trim().email('Please enter a valid email address'),
    mobile: z
      .string()
      .trim()
      .regex(/^\+?[0-9]{10,15}$/, 'Mobile number must be 10 to 15 digits (optional + prefix)'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
      .regex(/[0-9]/, 'Password must contain at least one number'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

const loginSchema = z.object({
  identifier: z.string().trim().min(3, 'Email or mobile number is required'),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional().default(false),
});

function sanitizeUser(user) {
  return {
    id: user._id,
    fullName: user.fullName,
    email: user.email,
    mobile: user.mobile,
    role: user.role,
    avatarUrl: user.avatarUrl,
    dateOfBirth: user.dateOfBirth,
    address: user.address,
    emergencyMedicalInfo: user.emergencyMedicalInfo,
    emailVerified: user.emailVerified,
    lastKnownLocation: user.lastKnownLocation,
    locationSharing: user.locationSharing,
    createdAt: user.createdAt,
  };
}

router.post('/register', validateBody(registerSchema), async (req, res) => {
  try {
    const { fullName, email, mobile, password } = req.validated;
    const normalizedEmail = email.toLowerCase();

    const existing = await User.findOne({
      $or: [{ email: normalizedEmail }, { mobile }],
    });
    if (existing) {
      return res.status(409).json({
        error:
          existing.email === normalizedEmail
            ? 'An account with this email address already exists.'
            : 'An account with this mobile number already exists.',
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const verificationToken = crypto.randomBytes(24).toString('hex');

    const user = await User.create({
      fullName,
      email: normalizedEmail,
      mobile,
      passwordHash,
      role: 'user',
      emailVerificationToken: verificationToken,
      emailVerificationExpires: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    await UserSettings.create({ userId: user._id });

    // Link any existing trusted contact rows matching this new user's email/mobile
    await TrustedContact.updateMany(
      {
        linkedUserId: null,
        $or: [{ email: normalizedEmail }, { mobile }],
      },
      { $set: { linkedUserId: user._id } }
    );

    const emailResult = await sendEmailMessage({
      to: normalizedEmail,
      subject: 'Verify your GUARDIAN account',
      text: `Welcome to GUARDIAN, ${fullName}. Your email verification token is: ${verificationToken}`,
    });

    const tokenId = generateTokenId();
    const token = signSessionToken({ userId: user._id, role: user.role, tokenId });
    await Session.create({
      userId: user._id,
      tokenId,
      userAgent: req.headers['user-agent'] || '',
      ipAddress: req.ip || '',
      deviceLabel: parseDeviceLabel(req.headers['user-agent'] || ''),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    await LoginHistory.create({
      userId: user._id,
      identifier: normalizedEmail,
      ipAddress: req.ip || '',
      userAgent: req.headers['user-agent'] || '',
      deviceLabel: parseDeviceLabel(req.headers['user-agent'] || ''),
      status: 'success',
      reason: 'Account registration',
    });

    setAuthCookie(res, token, false);

    await createInAppNotification({
      userId: user._id,
      type: 'security_alert',
      title: 'Welcome to GUARDIAN',
      message:
        emailResult.status === 'delivered'
          ? 'Your account is created. Please check your email to verify your address.'
          : 'Your account is active. SMTP email verification is not configured; you can verify in Profile settings.',
      channel: 'in_app',
      deliveryStatus: 'delivered',
    });

    await recordAudit({
      actorId: user._id,
      actorRole: user.role,
      targetUserId: user._id,
      action: 'USER_REGISTERED',
      resource: 'User',
      req,
    });

    return res.status(201).json({
      user: sanitizeUser(user),
      emailVerificationDelivery: emailResult,
      ...(process.env.ALLOW_DEV_OTP_PREVIEW === 'true' && emailResult.status !== 'delivered'
        ? { devVerificationToken: verificationToken }
        : {}),
    });
  } catch (err) {
    console.error('[Auth Register Error]', err);
    return res.status(500).json({ error: 'Unable to create account right now.' });
  }
});

router.post('/login', validateBody(loginSchema), async (req, res) => {
  try {
    const { identifier, password, rememberMe } = req.validated;
    const normalized = identifier.toLowerCase();

    const user = await User.findOne({
      $or: [{ email: normalized }, { mobile: identifier }],
    }).select('+passwordHash');

    const deviceLabel = parseDeviceLabel(req.headers['user-agent'] || '');

    if (!user || !user.isActive) {
      await LoginHistory.create({
        userId: user?._id || null,
        identifier,
        ipAddress: req.ip || '',
        userAgent: req.headers['user-agent'] || '',
        deviceLabel,
        status: 'failed',
        reason: !user ? 'Account not found' : 'Account deactivated',
      });
      return res.status(401).json({ error: 'Invalid credentials or inactive account.' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      await LoginHistory.create({
        userId: user._id,
        identifier,
        ipAddress: req.ip || '',
        userAgent: req.headers['user-agent'] || '',
        deviceLabel,
        status: 'failed',
        reason: 'Incorrect password',
      });
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    const tokenId = generateTokenId();
    const token = signSessionToken({ userId: user._id, role: user.role, tokenId, rememberMe });
    const ttlMs = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;

    await Session.create({
      userId: user._id,
      tokenId,
      userAgent: req.headers['user-agent'] || '',
      ipAddress: req.ip || '',
      deviceLabel,
      rememberMe,
      expiresAt: new Date(Date.now() + ttlMs),
    });

    await LoginHistory.create({
      userId: user._id,
      identifier,
      ipAddress: req.ip || '',
      userAgent: req.headers['user-agent'] || '',
      deviceLabel,
      status: 'success',
      reason: 'Password login',
    });

    setAuthCookie(res, token, rememberMe);

    const settings = await UserSettings.findOne({ userId: user._id });
    if (settings?.notificationSettings?.accountSecurityAlerts !== false) {
      await createInAppNotification({
        userId: user._id,
        type: 'security_alert',
        title: 'New Sign-In Detected',
        message: `Signed in from ${deviceLabel}.`,
        channel: 'in_app',
        deliveryStatus: 'delivered',
      });
    }

    await recordAudit({
      actorId: user._id,
      actorRole: user.role,
      targetUserId: user._id,
      action: 'USER_LOGIN',
      resource: 'Session',
      details: { deviceLabel },
      req,
    });

    return res.json({
      user: sanitizeUser(user),
      settings,
      capabilities: getProviderCapabilities(),
    });
  } catch (err) {
    console.error('[Auth Login Error]', err);
    return res.status(500).json({ error: 'Login failed due to a server error.' });
  }
});

router.post('/logout', authenticate, async (req, res) => {
  try {
    req.session.revokedAt = new Date();
    await req.session.save();
    clearAuthCookie(res);
    await recordAudit({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'USER_LOGOUT',
      resource: 'Session',
      req,
    });
    return res.json({ message: 'Logged out successfully.' });
  } catch (err) {
    return res.status(500).json({ error: 'Logout failed.' });
  }
});

router.post('/logout-all', authenticate, async (req, res) => {
  try {
    await Session.updateMany(
      { userId: req.user._id, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    clearAuthCookie(res);
    await createInAppNotification({
      userId: req.user._id,
      type: 'security_alert',
      title: 'Logged Out From All Devices',
      message: 'All active GUARDIAN sessions were terminated as requested.',
      channel: 'in_app',
      deliveryStatus: 'delivered',
    });
    await recordAudit({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'LOGOUT_ALL_DEVICES',
      resource: 'Session',
      req,
    });
    return res.json({ message: 'All sessions have been terminated.' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to revoke all sessions.' });
  }
});

router.get('/me', authenticate, async (req, res) => {
  const settings =
    (await UserSettings.findOne({ userId: req.user._id })) ||
    (await UserSettings.create({ userId: req.user._id }));
  const unreadNotifications = await Notification.countDocuments({
    userId: req.user._id,
    read: false,
  });

  return res.json({
    user: sanitizeUser(req.user),
    settings,
    currentSessionId: req.session.tokenId,
    unreadNotifications,
    capabilities: getProviderCapabilities(),
  });
});

router.get('/sessions', authenticate, async (req, res) => {
  const [sessions, loginHistory] = await Promise.all([
    Session.find({ userId: req.user._id, revokedAt: null, expiresAt: { $gt: new Date() } }).sort({
      lastActiveAt: -1,
    }),
    LoginHistory.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(15),
  ]);

  return res.json({
    currentSessionId: req.session.tokenId,
    sessions,
    loginHistory,
  });
});

router.delete('/sessions/:tokenId', authenticate, async (req, res) => {
  const session = await Session.findOne({
    userId: req.user._id,
    tokenId: req.params.tokenId,
    revokedAt: null,
  });
  if (!session) {
    return res.status(404).json({ error: 'Active session not found.' });
  }
  session.revokedAt = new Date();
  await session.save();
  if (req.params.tokenId === req.session.tokenId) {
    clearAuthCookie(res);
  }
  await recordAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: 'SESSION_REVOKED',
    resource: 'Session',
    details: { revokedTokenId: req.params.tokenId },
    req,
  });
  return res.json({ message: 'Session revoked.' });
});

router.post('/verify-email', async (req, res) => {
  const { token } = req.body;
  if (!token) return res.status(400).json({ error: 'Verification token is required.' });
  const user = await User.findOne({
    emailVerificationToken: token,
    emailVerificationExpires: { $gt: new Date() },
  }).select('+emailVerificationToken +emailVerificationExpires');
  if (!user) return res.status(400).json({ error: 'Invalid or expired verification token.' });

  user.emailVerified = true;
  user.emailVerificationToken = undefined;
  user.emailVerificationExpires = undefined;
  await user.save();

  return res.json({ message: 'Email verified successfully.', emailVerified: true });
});

router.post('/resend-verification', authenticate, async (req, res) => {
  if (req.user.emailVerified) {
    return res.json({ message: 'Email is already verified.', emailVerified: true });
  }
  const verificationToken = crypto.randomBytes(24).toString('hex');
  req.user.emailVerificationToken = verificationToken;
  req.user.emailVerificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
  await req.user.save();

  const delivery = await sendEmailMessage({
    to: req.user.email,
    subject: 'Verify your GUARDIAN email',
    text: `Your GUARDIAN email verification token is: ${verificationToken}`,
  });

  return res.json({
    delivery,
    ...(process.env.ALLOW_DEV_OTP_PREVIEW === 'true' && delivery.status !== 'delivered'
      ? { devVerificationToken: verificationToken }
      : {}),
  });
});

router.post('/forgot-password', async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'Email address is required.' });

  const user = await User.findOne({ email: String(email).toLowerCase().trim() });
  if (!user) {
    return res.json({
      message: 'If an account matches that email, reset instructions have been prepared.',
    });
  }

  const resetToken = crypto.randomBytes(20).toString('hex');
  user.passwordResetToken = resetToken;
  user.passwordResetExpires = new Date(Date.now() + 30 * 60 * 1000);
  await user.save();

  const delivery = await sendEmailMessage({
    to: user.email,
    subject: 'GUARDIAN Password Reset',
    text: `Use this password reset token within 30 minutes: ${resetToken}`,
  });

  return res.json({
    message:
      delivery.status === 'delivered'
        ? 'Password reset instructions sent to your email.'
        : 'SMTP email service is not configured. See delivery status for local testing details.',
    delivery,
    ...(process.env.ALLOW_DEV_OTP_PREVIEW === 'true' && delivery.status !== 'delivered'
      ? { devResetToken: resetToken }
      : {}),
  });
});

router.post('/reset-password', async (req, res) => {
  const schema = z.object({
    token: z.string().min(6),
    newPassword: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Must include an uppercase letter')
      .regex(/[0-9]/, 'Must include a number'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid input' });
  }

  const user = await User.findOne({
    passwordResetToken: parsed.data.token,
    passwordResetExpires: { $gt: new Date() },
  }).select('+passwordResetToken +passwordResetExpires');

  if (!user) {
    return res.status(400).json({ error: 'Invalid or expired password reset token.' });
  }

  user.passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  await user.save();

  await Session.updateMany({ userId: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } });

  return res.json({ message: 'Password reset successful. Please log in with your new password.' });
});

export default router;
