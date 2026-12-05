import fs from 'fs';
import nodemailer from 'nodemailer';
import { Notification } from '../models/Notification.js';

let twilioClient = null;
let firebaseApp = null;
let mailTransporter = null;

function isSmsConfigured() {
  return Boolean(
    process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_PHONE_NUMBER
  );
}

function isPushConfigured() {
  return Boolean(
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON || process.env.FIREBASE_SERVICE_ACCOUNT_PATH
  );
}

function isEmailConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

export function getProviderCapabilities() {
  return {
    inApp: { provider: 'GUARDIAN In-App Engine', configured: true },
    sms: {
      provider: 'Twilio SMS Gateway',
      configured: isSmsConfigured(),
    },
    push: {
      provider: 'Firebase Cloud Messaging',
      configured: isPushConfigured(),
    },
    email: {
      provider: 'SMTP / Nodemailer',
      configured: isEmailConfigured(),
    },
    maps: {
      provider: process.env.GOOGLE_MAPS_API_KEY
        ? 'Google Maps & Places API'
        : 'OpenStreetMap (Leaflet + Overpass API)',
      googleConfigured: Boolean(process.env.GOOGLE_MAPS_API_KEY),
    },
  };
}

async function getTwilioClient() {
  if (!isSmsConfigured()) return null;
  if (!twilioClient) {
    const twilioMod = await import('twilio');
    const twilio = twilioMod.default || twilioMod;
    twilioClient = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
  }
  return twilioClient;
}

async function getFirebaseAdmin() {
  if (!isPushConfigured()) return null;
  if (!firebaseApp) {
    const adminMod = await import('firebase-admin');
    const admin = adminMod.default || adminMod;
    if (admin.apps.length === 0) {
      let serviceAccount;
      if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
        serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
      } else if (process.env.FIREBASE_SERVICE_ACCOUNT_PATH) {
        serviceAccount = JSON.parse(
          fs.readFileSync(process.env.FIREBASE_SERVICE_ACCOUNT_PATH, 'utf8')
        );
      }
      firebaseApp = admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
      });
    } else {
      firebaseApp = admin.app();
    }
  }
  return firebaseApp;
}

function getMailTransporter() {
  if (!isEmailConfigured()) return null;
  if (!mailTransporter) {
    mailTransporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }
  return mailTransporter;
}

export async function createInAppNotification({
  userId,
  incidentId = null,
  incidentCode = '',
  type,
  title,
  message,
  channel = 'in_app',
  deliveryStatus = 'delivered',
  deliveryDetail = 'Delivered to GUARDIAN Notification Centre',
  metadata = {},
}) {
  return Notification.create({
    userId,
    incidentId,
    incidentCode,
    type,
    title,
    message,
    channel,
    deliveryStatus,
    deliveryDetail,
    metadata,
  });
}

export async function sendSmsMessage({ to, body }) {
  if (!isSmsConfigured()) {
    return {
      status: 'not_configured',
      detail: 'SMS Gateway (Twilio) is not configured. Use manual fallback or configure .env.',
    };
  }
  try {
    const client = await getTwilioClient();
    const res = await client.messages.create({
      from: process.env.TWILIO_PHONE_NUMBER,
      to,
      body,
    });
    return {
      status: 'delivered',
      detail: `SMS accepted by Twilio (SID: ${res.sid})`,
    };
  } catch (err) {
    return {
      status: 'failed',
      detail: `SMS delivery error: ${err.message}`,
    };
  }
}

export async function sendPushNotification({ tokens = [], title, body, data = {} }) {
  if (!isPushConfigured()) {
    return {
      status: 'not_configured',
      detail: 'Firebase Cloud Messaging is not configured in environment.',
    };
  }
  if (!tokens || tokens.length === 0) {
    return {
      status: 'failed',
      detail: 'No registered device push tokens found for recipient.',
    };
  }
  try {
    const app = await getFirebaseAdmin();
    const messaging = app.messaging();
    const response = await messaging.sendEachForMulticast({
      tokens,
      notification: { title, body },
      data,
    });
    if (response.successCount > 0) {
      return {
        status: 'delivered',
        detail: `FCM delivered to ${response.successCount}/${tokens.length} device(s).`,
      };
    }
    return {
      status: 'failed',
      detail: 'FCM failed for all target device tokens.',
    };
  } catch (err) {
    return {
      status: 'failed',
      detail: `FCM error: ${err.message}`,
    };
  }
}

export async function sendEmailMessage({ to, subject, text, html }) {
  if (!to) {
    return { status: 'failed', detail: 'Recipient has no email address.' };
  }
  if (!isEmailConfigured()) {
    return {
      status: 'not_configured',
      detail: 'SMTP email service is not configured in environment.',
    };
  }
  try {
    const transporter = getMailTransporter();
    const info = await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to,
      subject,
      text,
      html,
    });
    return {
      status: 'delivered',
      detail: `Email sent (MessageId: ${info.messageId})`,
    };
  } catch (err) {
    return {
      status: 'failed',
      detail: `Email error: ${err.message}`,
    };
  }
}
