import { getPool } from '../db.js';
import { unauthorized } from '../errors.js';
import {
  clearSessionCookie,
  hashSessionToken,
  readSessionCookie
} from '../services/session.js';

export async function attachUser(req, res, next) {
  const token = readSessionCookie(req);
  if (!token) return next();

  const tokenHash = hashSessionToken(token);
  const [rows] = await getPool().execute(
    `SELECT
       s.id AS session_id,
       u.id,
       u.firebase_uid,
       u.email,
       u.display_name,
       u.photo_url,
       u.created_at
     FROM sessions s
     INNER JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > UTC_TIMESTAMP()
     LIMIT 1`,
    [tokenHash]
  );

  if (!rows.length) {
    clearSessionCookie(res);
    return next();
  }

  const row = rows[0];
  req.user = {
    id: Number(row.id),
    firebaseUid: row.firebase_uid,
    email: row.email,
    displayName: row.display_name,
    photoUrl: row.photo_url,
    createdAt: row.created_at
  };

  await getPool().execute(
    `UPDATE sessions
     SET last_used_at = UTC_TIMESTAMP()
     WHERE id = ? AND last_used_at < UTC_TIMESTAMP() - INTERVAL 5 MINUTE`,
    [row.session_id]
  );

  return next();
}

export function requireAuth(req, _res, next) {
  if (!req.user) {
    return next(unauthorized());
  }
  return next();
}
