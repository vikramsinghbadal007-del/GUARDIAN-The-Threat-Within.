import express from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { TrustedContact } from '../models/TrustedContact.js';
import { User } from '../models/User.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { sendEmailMessage, sendSmsMessage } from '../services/notificationService.js';
import { recordAudit } from '../utils/audit.js';

const router = express.Router();
router.use(authenticate);

const contactSchema = z.object({
  name: z.string().trim().min(2, 'Contact name is required').max(100),
  mobile: z
    .string()
    .trim()
    .regex(/^\+?[0-9]{10,15}$/, 'Valid mobile number (10-15 digits) is required'),
  email: z.string().trim().email('Invalid email').optional().or(z.literal('')),
  relationship: z.string().trim().min(2, 'Relationship is required').max(60),
  priority: z.number().int().min(1).max(20).optional(),
  notificationsEnabled: z.boolean().optional().default(true),
});

router.get('/', async (req, res) => {
  const contacts = await TrustedContact.find({ userId: req.user._id }).sort({ priority: 1, createdAt: 1 });
  res.json({ contacts });
});

router.post('/', validateBody(contactSchema), async (req, res) => {
  try {
    const data = req.validated;
    const count = await TrustedContact.countDocuments({ userId: req.user._id });
    const priority = data.priority || count + 1;

    const linkedUser = await User.findOne({
      _id: { $ne: req.user._id },
      $or: [
        { mobile: data.mobile },
        ...(data.email ? [{ email: data.email.toLowerCase() }] : []),
      ],
    });

    const contact = await TrustedContact.create({
      userId: req.user._id,
      name: data.name,
      mobile: data.mobile,
      email: data.email ? data.email.toLowerCase() : '',
      relationship: data.relationship,
      priority,
      notificationsEnabled: data.notificationsEnabled,
      verificationStatus: 'unverified',
      linkedUserId: linkedUser?._id || null,
    });

    await recordAudit({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'CONTACT_CREATED',
      resource: 'TrustedContact',
      details: { contactId: contact._id, priority: contact.priority },
      req,
    });

    res.status(201).json({ contact });
  } catch (err) {
    res.status(500).json({ error: 'Unable to create trusted contact.' });
  }
});

router.put('/reorder', async (req, res) => {
  const { orderedIds } = req.body;
  if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
    return res.status(400).json({ error: 'orderedIds array is required.' });
  }

  for (let i = 0; i < orderedIds.length; i++) {
    await TrustedContact.updateOne(
      { _id: orderedIds[i], userId: req.user._id },
      { $set: { priority: i + 1 } }
    );
  }

  const contacts = await TrustedContact.find({ userId: req.user._id }).sort({ priority: 1 });
  await recordAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: 'CONTACTS_REORDERED',
    resource: 'TrustedContact',
    req,
  });
  res.json({ contacts });
});

router.put('/:id', validateBody(contactSchema.partial()), async (req, res) => {
  const contact = await TrustedContact.findOne({ _id: req.params.id, userId: req.user._id });
  if (!contact) return res.status(404).json({ error: 'Trusted contact not found.' });

  const updates = req.validated;
  const mobileChanged = updates.mobile && updates.mobile !== contact.mobile;

  Object.assign(contact, updates);
  if (mobileChanged) {
    contact.verificationStatus = 'unverified';
    contact.verifiedAt = null;
  }
  await contact.save();

  res.json({ contact });
});

router.post('/:id/send-otp', async (req, res) => {
  const contact = await TrustedContact.findOne({ _id: req.params.id, userId: req.user._id });
  if (!contact) return res.status(404).json({ error: 'Trusted contact not found.' });

  const otp = String(Math.floor(100000 + Math.random() * 900000));
  const otpHash = crypto.createHash('sha256').update(otp).digest('hex');

  contact.verificationOtpHash = otpHash;
  contact.verificationOtpExpires = new Date(Date.now() + 10 * 60 * 1000);
  contact.verificationStatus = 'pending';

  const smsRes = await sendSmsMessage({
    to: contact.mobile,
    body: `GUARDIAN verification code for ${req.user.fullName}'s trusted contact circle: ${otp}`,
  });

  let emailRes = null;
  if (smsRes.status !== 'delivered' && contact.email) {
    emailRes = await sendEmailMessage({
      to: contact.email,
      subject: 'GUARDIAN Trusted Contact Verification Code',
      text: `Your verification code for ${req.user.fullName}'s GUARDIAN safety circle is: ${otp}`,
    });
  }

  const deliveredExternally =
    smsRes.status === 'delivered' || emailRes?.status === 'delivered';
  contact.verificationSentVia =
    smsRes.status === 'delivered' ? 'sms' : emailRes?.status === 'delivered' ? 'email' : 'local_pending';
  await contact.save();

  res.json({
    contact: {
      ...contact.toObject(),
      verificationOtpHash: undefined,
      verificationOtpExpires: undefined,
    },
    delivery: smsRes.status === 'delivered' ? smsRes : emailRes || smsRes,
    ...(process.env.ALLOW_DEV_OTP_PREVIEW === 'true' && !deliveredExternally
      ? {
          devOtpCode: otp,
          devNotice:
            'External SMS/Email gateway not configured. Showing local-dev verification code honestly (not sent via SMS).',
        }
      : {}),
  });
});

router.post('/:id/verify-otp', async (req, res) => {
  const { otp } = req.body;
  if (!otp || String(otp).trim().length < 4) {
    return res.status(400).json({ error: 'Valid verification code is required.' });
  }

  const contact = await TrustedContact.findOne({ _id: req.params.id, userId: req.user._id }).select(
    '+verificationOtpHash +verificationOtpExpires'
  );
  if (!contact) return res.status(404).json({ error: 'Trusted contact not found.' });

  if (!contact.verificationOtpHash || !contact.verificationOtpExpires) {
    return res.status(400).json({ error: 'No active verification code found. Request a new code.' });
  }
  if (contact.verificationOtpExpires < new Date()) {
    return res.status(400).json({ error: 'Verification code expired. Please request a new code.' });
  }

  const candidateHash = crypto.createHash('sha256').update(String(otp).trim()).digest('hex');
  if (candidateHash !== contact.verificationOtpHash) {
    return res.status(400).json({ error: 'Incorrect verification code.' });
  }

  contact.verificationStatus = 'verified';
  contact.verifiedAt = new Date();
  contact.verificationOtpHash = undefined;
  contact.verificationOtpExpires = undefined;
  await contact.save();

  await recordAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: 'CONTACT_VERIFIED',
    resource: 'TrustedContact',
    details: { contactId: contact._id },
    req,
  });

  res.json({ contact });
});

router.delete('/:id', async (req, res) => {
  const deleted = await TrustedContact.findOneAndDelete({
    _id: req.params.id,
    userId: req.user._id,
  });
  if (!deleted) return res.status(404).json({ error: 'Trusted contact not found.' });

  // Re-normalize remaining priorities cleanly
  const remaining = await TrustedContact.find({ userId: req.user._id }).sort({ priority: 1 });
  for (let i = 0; i < remaining.length; i++) {
    if (remaining[i].priority !== i + 1) {
      remaining[i].priority = i + 1;
      await remaining[i].save();
    }
  }

  await recordAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: 'CONTACT_DELETED',
    resource: 'TrustedContact',
    details: { contactId: req.params.id },
    req,
  });

  res.json({ message: 'Contact deleted.', contacts: remaining });
});

export default router;
