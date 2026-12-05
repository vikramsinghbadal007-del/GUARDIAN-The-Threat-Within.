import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';

import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { UserSettings } from '../src/models/UserSettings.js';
import { Responder } from '../src/models/Responder.js';
import { SafetyTimer } from '../src/models/SafetyTimer.js';
import { dispatchEscalationLevel } from '../src/services/escalationService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mongoServer;
let server;
let baseUrl;

function extractCookie(res) {
  const raw = res.headers.get('set-cookie');
  if (!raw) return '';
  return raw.split(';')[0];
}

async function apiFetch(route, { method = 'GET', body, cookie = '' } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data, cookie: extractCookie(res) || cookie };
}

test.before(async () => {
  process.env.ALLOW_DEV_OTP_PREVIEW = 'true';
  process.env.JWT_ACCESS_SECRET = 'test_secret_guardian_2026';

  mongoServer = await MongoMemoryServer.create({
    instance: { dbName: 'guardian_test' },
  });
  await mongoose.connect(mongoServer.getUri());

  const app = createApp();
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}/api`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) await new Promise((r) => server.close(r));
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
});

test('GUARDIAN full-stack workflow integration tests', async () => {
  // 1. Unauthenticated access must be rejected
  const unauth = await apiFetch('/auth/me');
  assert.equal(unauth.status, 401);

  // 2. Register primary user & responder user
  const regUser = await apiFetch('/auth/register', {
    method: 'POST',
    body: {
      fullName: 'Riya Verma',
      email: 'riya@example.com',
      mobile: '+919988776655',
      password: 'Password123',
      confirmPassword: 'Password123',
    },
  });
  assert.equal(regUser.status, 201);
  const userCookie = regUser.cookie;
  assert.ok(userCookie.includes('guardian_token='));

  const regContactUser = await apiFetch('/auth/register', {
    method: 'POST',
    body: {
      fullName: 'Sunita Verma',
      email: 'sunita@example.com',
      mobile: '+919911223344',
      password: 'Password123',
      confirmPassword: 'Password123',
    },
  });
  assert.equal(regContactUser.status, 201);
  const contactCookie = regContactUser.cookie;

  // 3. Profile editing & persistence
  const profUpdate = await apiFetch('/profile/personal', {
    method: 'PUT',
    cookie: userCookie,
    body: {
      fullName: 'Riya Verma Updated',
      email: 'riya@example.com',
      mobile: '+919988776655',
      address: 'Sector 18, Noida',
      emergencyMedicalInfo: { bloodGroup: 'B+', allergies: 'Penicillin' },
    },
  });
  assert.equal(profUpdate.status, 200);
  assert.equal(profUpdate.data.user.fullName, 'Riya Verma Updated');

  // Settings persistence (Dark mode + Hindi)
  const settingsRes = await apiFetch('/profile/settings', {
    method: 'PUT',
    cookie: userCookie,
    body: {
      appearanceSettings: { theme: 'dark', language: 'hi' },
      emergencyPreferences: { escalationWaitMinutes: 1 },
    },
  });
  assert.equal(settingsRes.status, 200);
  assert.equal(settingsRes.data.settings.appearanceSettings.theme, 'dark');
  assert.equal(settingsRes.data.settings.appearanceSettings.language, 'hi');

  // 4. Trusted contact creation, unverified blocking, OTP verification & priority reordering
  const c1 = await apiFetch('/contacts', {
    method: 'POST',
    cookie: userCookie,
    body: {
      name: 'Sunita Verma',
      mobile: '+919911223344',
      email: 'sunita@example.com',
      relationship: 'Mother',
    },
  });
  assert.equal(c1.status, 201);
  assert.equal(c1.data.contact.verificationStatus, 'unverified');

  const c2 = await apiFetch('/contacts', {
    method: 'POST',
    cookie: userCookie,
    body: {
      name: 'Backup Friend',
      mobile: '+919900112233',
      email: 'backup@example.com',
      relationship: 'Friend',
    },
  });
  assert.equal(c2.status, 201);

  // Send OTP & verify contact 1
  const sendOtp = await apiFetch(`/contacts/${c1.data.contact._id}/send-otp`, {
    method: 'POST',
    cookie: userCookie,
  });
  assert.equal(sendOtp.status, 200);
  assert.ok(sendOtp.data.devOtpCode);

  const verifyOtp = await apiFetch(`/contacts/${c1.data.contact._id}/verify-otp`, {
    method: 'POST',
    cookie: userCookie,
    body: { otp: sendOtp.data.devOtpCode },
  });
  assert.equal(verifyOtp.status, 200);
  assert.equal(verifyOtp.data.contact.verificationStatus, 'verified');

  // Reorder contacts
  const reorder = await apiFetch('/contacts/reorder', {
    method: 'PUT',
    cookie: userCookie,
    body: { orderedIds: [c2.data.contact._id, c1.data.contact._id] },
  });
  assert.equal(reorder.status, 200);
  // Restore c1 as priority 1
  await apiFetch('/contacts/reorder', {
    method: 'PUT',
    cookie: userCookie,
    body: { orderedIds: [c1.data.contact._id, c2.data.contact._id] },
  });

  // 5. Location update & SOS Activation
  const locUpd = await apiFetch('/location/update', {
    method: 'POST',
    cookie: userCookie,
    body: { lat: 28.6139, lng: 77.209, accuracy: 18 },
  });
  assert.equal(locUpd.status, 200);

  const sos = await apiFetch('/sos/activate', {
    method: 'POST',
    cookie: userCookie,
    body: { lat: 28.6139, lng: 77.209, accuracy: 15, locationSource: 'gps', activationMethod: 'long_press' },
  });
  assert.equal(sos.status, 201);
  assert.ok(sos.data.incident.incidentCode.startsWith('GRD-'));
  // Verify unverified contact c2 was skipped and verified contact c1 got in_app delivered & honest sms not_configured
  const attempts = sos.data.incident.notificationAttempts;
  assert.ok(attempts.some((a) => a.status === 'skipped_unverified'));
  assert.ok(attempts.some((a) => a.channel === 'in_app' && a.status === 'delivered'));
  assert.ok(attempts.some((a) => a.channel === 'sms' && a.status === 'not_configured'));

  // 6. Responder / Authorized Contact Dashboard & Acknowledgement
  const respList = await apiFetch('/responder/incidents', { cookie: contactCookie });
  assert.equal(respList.status, 200);
  assert.equal(respList.data.incidents.length, 1);

  const ackRes = await apiFetch(`/responder/incidents/${sos.data.incident._id}/acknowledge`, {
    method: 'POST',
    cookie: contactCookie,
    body: { notes: 'I am on my way now' },
  });
  assert.equal(ackRes.status, 200);
  assert.equal(ackRes.data.incident.status, 'acknowledged');

  // Unauthorized third user must be blocked from incident location
  const stranger = await apiFetch('/auth/register', {
    method: 'POST',
    body: {
      fullName: 'Stranger User',
      email: 'stranger@example.com',
      mobile: '+919955443322',
      password: 'Password123',
      confirmPassword: 'Password123',
    },
  });
  const forbidden = await apiFetch(`/responder/incidents/${sos.data.incident._id}/locations`, {
    cookie: stranger.cookie,
  });
  assert.equal(forbidden.status, 403);

  // Resolve incident
  const resolveRes = await apiFetch(`/sos/${sos.data.incident._id}/resolve`, {
    method: 'POST',
    cookie: userCookie,
    body: { notes: 'Safe at home' },
  });
  assert.equal(resolveRes.status, 200);
  assert.equal(resolveRes.data.incident.status, 'resolved');

  // 7. Safety Timer lifecycle
  const startTimer = await apiFetch('/timers', {
    method: 'POST',
    cookie: userCookie,
    body: { destination: 'Home', durationMinutes: 20 },
  });
  assert.equal(startTimer.status, 201);
  const extTimer = await apiFetch(`/timers/${startTimer.data.timer._id}/extend`, {
    method: 'POST',
    cookie: userCookie,
    body: { extraMinutes: 10 },
  });
  assert.equal(extTimer.status, 200);
  assert.equal(extTimer.data.timer.durationMinutes, 30);

  const safeTimer = await apiFetch(`/timers/${startTimer.data.timer._id}/safe`, {
    method: 'POST',
    cookie: userCookie,
  });
  assert.equal(safeTimer.status, 200);
  assert.equal(safeTimer.data.timer.status, 'safe_confirmed');

  // 8. Admin Overview & Privacy Check
  const adminHash = await bcrypt.hash('AdminPass123', 10);
  const adminUser = await User.create({
    fullName: 'Admin One',
    email: 'admin1@guardian.local',
    mobile: '+919000000099',
    passwordHash: adminHash,
    role: 'admin',
    emailVerified: true,
  });
  await UserSettings.create({ userId: adminUser._id });
  const adminLogin = await apiFetch('/auth/login', {
    method: 'POST',
    body: { identifier: 'admin1@guardian.local', password: 'AdminPass123' },
  });
  assert.equal(adminLogin.status, 200);

  const adminOv = await apiFetch('/admin/overview', { cookie: adminLogin.cookie });
  assert.equal(adminOv.status, 200);
  assert.ok(adminOv.data.users.total >= 3);

  // 9. Logout all devices revokes session immediately
  const logoutAll = await apiFetch('/auth/logout-all', {
    method: 'POST',
    cookie: userCookie,
  });
  assert.equal(logoutAll.status, 200);
  const afterLogout = await apiFetch('/auth/me', { cookie: userCookie });
  assert.equal(afterLogout.status, 401);
});
