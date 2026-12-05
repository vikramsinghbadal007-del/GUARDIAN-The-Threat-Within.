import express from 'express';
import { Emergency } from '../models/Emergency.js';
import { TrustedContact } from '../models/TrustedContact.js';
import { SafetyTimer } from '../models/SafetyTimer.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();
router.use(authenticate);

router.get('/dashboard', async (req, res) => {
  const userId = req.user._id;

  const [
    totalIncidents,
    activeIncidents,
    resolvedIncidents,
    trustedContacts,
    verifiedContacts,
    safetyCheckinsCompleted,
    missedCheckins,
    recentIncidents,
    recentTimers,
  ] = await Promise.all([
    Emergency.countDocuments({ userId }),
    Emergency.countDocuments({
      userId,
      status: { $nin: ['resolved', 'cancelled'] },
    }),
    Emergency.countDocuments({ userId, status: 'resolved' }),
    TrustedContact.countDocuments({ userId }),
    TrustedContact.countDocuments({ userId, verificationStatus: 'verified' }),
    SafetyTimer.countDocuments({ userId, status: 'safe_confirmed' }),
    SafetyTimer.countDocuments({ userId, status: 'missed' }),
    Emergency.find({ userId }).sort({ createdAt: -1 }).limit(100).select('status createdAt'),
    SafetyTimer.find({ userId }).sort({ createdAt: -1 }).limit(100).select('status createdAt'),
  ]);

  // Build real 7-day activity trend from DB records (no hardcoded fake data)
  const dayBuckets = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const nextD = new Date(d);
    nextD.setDate(d.getDate() + 1);

    const label = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    const incidentsCount = recentIncidents.filter(
      (inc) => inc.createdAt >= d && inc.createdAt < nextD
    ).length;
    const checkinsCount = recentTimers.filter(
      (t) => t.createdAt >= d && t.createdAt < nextD && t.status === 'safe_confirmed'
    ).length;
    const missedCount = recentTimers.filter(
      (t) => t.createdAt >= d && t.createdAt < nextD && t.status === 'missed'
    ).length;

    dayBuckets.push({
      date: label,
      incidents: incidentsCount,
      checkins: checkinsCount,
      missed: missedCount,
    });
  }

  res.json({
    stats: {
      totalIncidents,
      activeIncidents,
      resolvedIncidents,
      trustedContacts,
      verifiedContacts,
      safetyCheckinsCompleted,
      missedCheckins,
    },
    activityTrend: dayBuckets,
  });
});

export default router;
