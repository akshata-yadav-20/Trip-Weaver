import crypto from 'node:crypto';
import { config } from '../config.js';
import { getPool } from '../db.js';

const cookieBaseOptions = Object.freeze({
  httpOnly: true,
  sameSite: 'lax',
  secure: config.session.secure,
  path: '/'
});

export function hashSessionToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function readSessionCookie(req) {
  return req.cookies?.[config.session.cookieName] || null;
}

export async function revokeSessionToken(token) {
  if (!token) return;
  await getPool().execute('DELETE FROM sessions WHERE token_hash = ?', [hashSessionToken(token)]);
}

export async function createSession(userId, res, previousToken = null) {
  if (previousToken) {
    await revokeSessionToken(previousToken);
  }

  const token = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashSessionToken(token);
  const expiresAt = new Date(Date.now() + config.session.ttlMs);

  const pool = getPool();
  await pool.execute('DELETE FROM sessions WHERE expires_at <= UTC_TIMESTAMP()');
  await pool.execute(
    'INSERT INTO sessions (user_id, token_hash, expires_at, last_used_at) VALUES (?, ?, ?, UTC_TIMESTAMP())',
    [userId, tokenHash, expiresAt]
  );

  res.cookie(config.session.cookieName, token, {
    ...cookieBaseOptions,
    maxAge: config.session.ttlMs
  });
}

export function clearSessionCookie(res) {
  res.clearCookie(config.session.cookieName, cookieBaseOptions);
}
