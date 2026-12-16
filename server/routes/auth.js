import { Router } from 'express';
import { config } from '../config.js';
import { getPool } from '../db.js';
import { AppError, unauthorized } from '../errors.js';
import { getFirebaseAuth } from '../firebase.js';
import { attachUser, requireAuth } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rate-limits.js';
import {
  clearSessionCookie,
  createSession,
  readSessionCookie,
  revokeSessionToken
} from '../services/session.js';

const router = Router();

function truncate(value, max) {
  if (!value) return null;
  return String(value).slice(0, max);
}

function mapUser(user) {
  return {
    id: Number(user.id),
    displayName: user.display_name,
    email: user.email,
    photoUrl: user.photo_url,
    createdAt: user.created_at
  };
}

router.post('/session', authLimiter, async (req, res) => {
  if (!config.firebase.adminConfigured) {
    throw new AppError(
      503,
      'AUTH_NOT_CONFIGURED',
      'Sign-in is not configured on this server yet.'
    );
  }

  const authorization = req.get('authorization') || '';
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    throw unauthorized('A sign-in token is required.');
  }

  let decoded;
  try {
    decoded = await getFirebaseAuth().verifyIdToken(match[1], true);
  } catch (error) {
    if (error instanceof AppError) throw error;
    console.warn('[auth] Firebase token verification failed:', error?.code || error?.message);
    throw unauthorized('Your sign-in could not be verified. Please try again.');
  }

  if (!decoded?.uid) {
    throw unauthorized('Your sign-in could not be verified. Please try again.');
  }

  const email = truncate(decoded.email, 320);
  const displayName =
    truncate(decoded.name, 120) ||
    (decoded.email ? decoded.email.split('@')[0].slice(0, 120) : 'Traveller');
  const photoUrl = truncate(decoded.picture, 1024);
  const pool = getPool();

  await pool.execute(
    `INSERT INTO users (firebase_uid, email, display_name, photo_url, last_login_at)
     VALUES (?, ?, ?, ?, UTC_TIMESTAMP())
     ON DUPLICATE KEY UPDATE
       email = COALESCE(?, email),
       display_name = IF(? = '', display_name, ?),
       photo_url = COALESCE(?, photo_url),
       last_login_at = UTC_TIMESTAMP()`,
    [decoded.uid, email, displayName, photoUrl, email, displayName, displayName, photoUrl]
  );

  const [rows] = await pool.execute(
    `SELECT id, display_name, email, photo_url, created_at
     FROM users WHERE firebase_uid = ? LIMIT 1`,
    [decoded.uid]
  );

  if (!rows.length) {
    throw new AppError(500, 'USER_CREATE_FAILED', 'Your account could not be prepared.');
  }

  await createSession(rows[0].id, res, readSessionCookie(req));
  res.status(201).json({ user: mapUser(rows[0]) });
});

router.get('/me', attachUser, requireAuth, (req, res) => {
  res.json({
    user: {
      id: req.user.id,
      displayName: req.user.displayName,
      email: req.user.email,
      photoUrl: req.user.photoUrl,
      createdAt: req.user.createdAt
    }
  });
});

router.delete('/session', async (req, res) => {
  const token = readSessionCookie(req);
  clearSessionCookie(res);
  if (token) {
    try {
      await revokeSessionToken(token);
    } catch (error) {
      console.error('[auth] Could not revoke session during logout:', error?.message);
    }
  }
  res.status(204).end();
});

export default router;
