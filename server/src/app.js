import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';

import authRoutes from './routes/auth.js';
import contactRoutes from './routes/contacts.js';
import sosRoutes from './routes/sos.js';
import locationRoutes from './routes/location.js';
import timerRoutes from './routes/timers.js';
import profileRoutes from './routes/profile.js';
import notificationRoutes from './routes/notifications.js';
import responderRoutes from './routes/responder.js';
import analyticsRoutes from './routes/analytics.js';
import adminRoutes from './routes/admin.js';
import { getDbConnectionInfo } from './config/db.js';
import { getProviderCapabilities } from './services/notificationService.js';
import { recordAudit } from './utils/audit.js';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim());

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error('CORS policy rejected origin'), false);
      },
      credentials: true,
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));

  const generalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 600,
    standardHeaders: true,
    legacyHeaders: false,
  });

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 60,
    message: { error: 'Too many authentication requests. Please wait a few minutes.' },
  });

  app.use('/api', generalLimiter);
  app.use('/api/auth', authLimiter);

  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      service: 'GUARDIAN API',
      database: getDbConnectionInfo(),
      providers: getProviderCapabilities(),
      timestamp: new Date().toISOString(),
    });
  });

  app.post('/api/contact-inquiry', async (req, res) => {
    const { name, email, message } = req.body || {};
    if (!name || !email || !message) {
      return res.status(400).json({ error: 'Name, email, and message are required.' });
    }
    await recordAudit({
      actorRole: 'public',
      action: 'PUBLIC_INQUIRY_SUBMITTED',
      resource: 'ContactInquiry',
      details: { name: String(name).slice(0, 80), email: String(email).slice(0, 120) },
      req,
    });
    res.status(201).json({
      message: 'Thank you. Your inquiry has been recorded by the GUARDIAN support desk.',
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/contacts', contactRoutes);
  app.use('/api/sos', sosRoutes);
  app.use('/api/location', locationRoutes);
  app.use('/api/timers', timerRoutes);
  app.use('/api/profile', profileRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/responder', responderRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/admin', adminRoutes);

  app.use('/api/*', (req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use((err, req, res, _next) => {
    console.error('[Server Error]', err.message);
    res.status(500).json({ error: 'Internal server error.' });
  });

  return app;
}
