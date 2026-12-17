import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const serverDir = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(serverDir, '..');
const env = process.env;

function intEnv(name, fallback) {
  const raw = env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number.parseInt(raw, 10);
  return Number.isFinite(value) ? value : fallback;
}

function boolEnv(name, fallback = false) {
  const raw = env[name];
  if (raw === undefined || raw === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(raw.toLowerCase());
}

function parseTrustProxy(raw) {
  if (!raw || raw === 'false' || raw === '0') return false;
  if (raw === 'true') return true;
  if (/^\d+$/.test(raw)) return Number(raw);
  return raw;
}

const nodeEnv = env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';
const port = intEnv('PORT', 3000);
const appOrigin = (env.APP_ORIGIN || `http://localhost:${port}`).replace(/\/+$/, '');

const firebaseProjectId = env.FIREBASE_PROJECT_ID || '';
const firebaseWeb = {
  apiKey: env.FIREBASE_API_KEY || '',
  authDomain: env.FIREBASE_AUTH_DOMAIN || '',
  projectId: firebaseProjectId,
  appId: env.FIREBASE_APP_ID || '',
  messagingSenderId: env.FIREBASE_MESSAGING_SENDER_ID || '',
  storageBucket: env.FIREBASE_STORAGE_BUCKET || ''
};
const firebaseWebConfigured = Boolean(
  firebaseWeb.apiKey && firebaseWeb.authDomain && firebaseWeb.projectId && firebaseWeb.appId
);
const firebaseAdminConfigured = Boolean(
  env.FIREBASE_SERVICE_ACCOUNT_JSON ||
    (firebaseProjectId && env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY) ||
    (firebaseProjectId && env.GOOGLE_APPLICATION_CREDENTIALS)
);

const cookieSecure = boolEnv('COOKIE_SECURE', isProduction);
const sessionTtlDays = Math.max(1, Math.min(30, intEnv('SESSION_TTL_DAYS', 7)));

export const config = Object.freeze({
  rootDir,
  publicDir: path.join(rootDir, 'public'),
  serverDir,
  sqlDir: path.join(serverDir, 'sql'),
  nodeEnv,
  isProduction,
  port,
  host: env.HOST || '0.0.0.0',
  appOrigin,
  trustProxy: parseTrustProxy(env.TRUST_PROXY),
  session: Object.freeze({
    cookieName: 'tw_session',
    ttlDays: sessionTtlDays,
    ttlMs: sessionTtlDays * 24 * 60 * 60 * 1000,
    secure: cookieSecure
  }),
  db: Object.freeze({
    host: env.MYSQL_HOST || '127.0.0.1',
    port: intEnv('MYSQL_PORT', 3306),
    user: env.MYSQL_USER || 'root',
    password: env.MYSQL_PASSWORD || '',
    database: env.MYSQL_DATABASE || 'tripweaver_app',
    connectionLimit: Math.max(1, intEnv('MYSQL_CONNECTION_LIMIT', 10)),
    ssl: boolEnv('MYSQL_SSL')
      ? { rejectUnauthorized: boolEnv('MYSQL_SSL_REJECT_UNAUTHORIZED', true) }
      : undefined
  }),
  firebase: Object.freeze({
    projectId: firebaseProjectId,
    clientEmail: env.FIREBASE_CLIENT_EMAIL || '',
    privateKey: (env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
    serviceAccountJson: env.FIREBASE_SERVICE_ACCOUNT_JSON || '',
    web: Object.freeze(firebaseWeb),
    webConfigured: firebaseWebConfigured,
    adminConfigured: firebaseAdminConfigured,
    authReady: firebaseWebConfigured && firebaseAdminConfigured
  }),
  ai: Object.freeze({
    provider: (env.AI_PROVIDER || 'openai').trim().toLowerCase(),
    model: (env.AI_MODEL || '').trim(),
    maxOutputTokens: Math.max(512, intEnv('AI_MAX_OUTPUT_TOKENS', 8192)),
    timeoutMs: Math.max(10_000, intEnv('AI_TIMEOUT_MS', 90_000)),
    anthropicVersion: env.ANTHROPIC_VERSION || '2023-06-01',
    keys: Object.freeze({
      openai: env.OPENAI_API_KEY || '',
      anthropic: env.ANTHROPIC_API_KEY || '',
      gemini: env.GEMINI_API_KEY || ''
    })
  }),
  routing: Object.freeze({
    photonUrl: (env.PHOTON_URL || 'https://photon.komoot.io').replace(/\/+$/, ''),
    osrmUrl: (env.OSRM_URL || 'https://router.project-osrm.org').replace(/\/+$/, ''),
    timeoutMs: Math.max(3000, intEnv('ROUTE_UPSTREAM_TIMEOUT_MS', 10_000)),
    minIntervalMs: Math.max(0, intEnv('ROUTE_UPSTREAM_MIN_INTERVAL_MS', 1000))
  })
});
