import jwt from 'jsonwebtoken';
import crypto from 'crypto';

const ACCESS_SECRET = () => process.env.JWT_ACCESS_SECRET || 'guardian_fallback_dev_secret';

export function generateTokenId() {
  return crypto.randomUUID();
}

export function signSessionToken({ userId, role, tokenId, rememberMe = false }) {
  const expiresIn = rememberMe ? '30d' : process.env.JWT_EXPIRES_IN || '7d';
  return jwt.sign({ sub: String(userId), role, jti: tokenId }, ACCESS_SECRET(), { expiresIn });
}

export function verifySessionToken(token) {
  return jwt.verify(token, ACCESS_SECRET());
}

export function setAuthCookie(res, token, rememberMe = false) {
  const maxAgeMs = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;
  res.cookie('guardian_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === 'true',
    maxAge: maxAgeMs,
    path: '/',
  });
}

export function clearAuthCookie(res) {
  res.clearCookie('guardian_token', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === 'true',
    path: '/',
  });
}

export function parseDeviceLabel(userAgent = '') {
  const ua = userAgent.toLowerCase();
  let os = 'Unknown OS';
  if (ua.includes('windows')) os = 'Windows';
  else if (ua.includes('android')) os = 'Android';
  else if (ua.includes('iphone') || ua.includes('ipad')) os = 'iOS';
  else if (ua.includes('mac os')) os = 'macOS';
  else if (ua.includes('linux')) os = 'Linux';

  let browser = 'Browser';
  if (ua.includes('edg/')) browser = 'Edge';
  else if (ua.includes('chrome/')) browser = 'Chrome';
  else if (ua.includes('firefox/')) browser = 'Firefox';
  else if (ua.includes('safari/') && !ua.includes('chrome/')) browser = 'Safari';

  return `${browser} on ${os}`;
}
