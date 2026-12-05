import { verifySessionToken } from '../utils/authTokens.js';
import { Session } from '../models/Session.js';
import { User } from '../models/User.js';

export async function authenticate(req, res, next) {
  try {
    let token = req.cookies?.guardian_token;
    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.slice(7);
    }

    if (!token) {
      return res.status(401).json({ error: 'Authentication required. Please log in.' });
    }

    const decoded = verifySessionToken(token);
    const session = await Session.findOne({
      tokenId: decoded.jti,
      userId: decoded.sub,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    });

    if (!session) {
      return res.status(401).json({ error: 'Session expired or revoked. Please log in again.' });
    }

    const user = await User.findById(decoded.sub);
    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'Account unavailable or deactivated.' });
    }

    // Throttle lastActiveAt DB writes to once every 60 seconds
    if (Date.now() - new Date(session.lastActiveAt).getTime() > 60_000) {
      session.lastActiveAt = new Date();
      await session.save();
    }

    req.user = user;
    req.session = session;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: 'Access denied. You do not have permission to access this resource.',
      });
    }
    next();
  };
}
