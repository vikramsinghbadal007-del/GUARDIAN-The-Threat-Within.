import express from 'express';
import { Notification } from '../models/Notification.js';
import { authenticate } from '../middleware/auth.js';
import { getProviderCapabilities } from '../services/notificationService.js';

const router = express.Router();
router.use(authenticate);

router.get('/', async (req, res) => {
  const [notifications, unreadCount] = await Promise.all([
    Notification.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(80),
    Notification.countDocuments({ userId: req.user._id, read: false }),
  ]);

  res.json({
    notifications,
    unreadCount,
    capabilities: getProviderCapabilities(),
  });
});

router.put('/read-all', async (req, res) => {
  await Notification.updateMany(
    { userId: req.user._id, read: false },
    { $set: { read: true, readAt: new Date() } }
  );
  res.json({ message: 'All notifications marked as read.' });
});

router.put('/:id/read', async (req, res) => {
  const item = await Notification.findOneAndUpdate(
    { _id: req.params.id, userId: req.user._id },
    { $set: { read: true, readAt: new Date() } },
    { new: true }
  );
  if (!item) return res.status(404).json({ error: 'Notification not found.' });
  res.json({ notification: item });
});

router.post('/fcm-token', async (req, res) => {
  const { token } = req.body;
  if (!token || typeof token !== 'string') {
    return res.status(400).json({ error: 'Valid FCM token string is required.' });
  }
  if (!req.user.fcmTokens.includes(token)) {
    req.user.fcmTokens.push(token);
    await req.user.save();
  }
  res.json({ registeredTokens: req.user.fcmTokens.length });
});

export default router;
