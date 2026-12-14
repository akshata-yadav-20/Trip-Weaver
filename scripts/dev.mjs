import http from 'node:http';
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { randomBytes } from 'node:crypto';
import { createApp } from '../backend/src/app.js';
import { createDemoStore } from '../backend/src/store/demo-store.js';

const ROOT = resolve(import.meta.dirname, '..');
const FRONTEND = join(ROOT, 'frontend');
const DATA_DIR = join(ROOT, '.data');
const SNAPSHOT_FILE = join(DATA_DIR, 'demo-store.json');
const SECRET_FILE = join(DATA_DIR, 'session-secret');
const PORT = Number(process.env.PORT || 8787);

mkdirSync(DATA_DIR, { recursive: true });

function loadSecret() {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 24 && !process.env.SESSION_SECRET.includes('change-me')) {
    return process.env.SESSION_SECRET;
  }
  if (existsSync(SECRET_FILE)) return readFileSync(SECRET_FILE, 'utf8').trim();
  const secret = randomBytes(32).toString('hex');
  writeFileSync(SECRET_FILE, secret, 'utf8');
  return secret;
}

function loadSnapshot() {
  if (!existsSync(SNAPSHOT_FILE)) return null;
  try {
    const parsed = JSON.parse(readFileSync(SNAPSHOT_FILE, 'utf8'));
    console.log(`[dev] Restored demo data from .data/demo-store.json (${parsed.exportedAt || 'unknown date'})`);
    return parsed;
  } catch (error) {
    console.warn('[dev] Could not read demo snapshot; starting fresh.', error.message);
    return null;
  }
}

let saveTimer = null;
let saving = false;
function scheduleSave(store) {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    if (saving) return;
    saving = true;
    try {
      writeFileSync(SNAPSHOT_FILE, JSON.stringify(store.exportSnapshot(), null, 2), 'utf8');
      console.log('[dev] Demo data persisted to .data/demo-store.json');
    } catch (error) {
      console.warn('[dev] Failed to persist demo data:', error.message);
    } finally {
      saving = false;
    }
  }, 450);
}

const env = {
  ...process.env,
  APP_ENV: process.env.APP_ENV || 'development',
  APP_ORIGIN: process.env.APP_ORIGIN || `http://localhost:${PORT}`,
  SESSION_SECRET: loadSecret()
};

const snapshot = loadSnapshot();
const store = await createDemoStore({ snapshot, onChange: scheduleSave });
const app = await createApp({ env, demoStore: store });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.webmanifest': 'application/manifest+json'
};

function serveStatic(req, res, pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad request');
    return;
  }
  const candidate = resolve(FRONTEND, `.${decoded}`);
  if (!candidate.startsWith(FRONTEND)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }
  let filePath = candidate;
  if (existsSync(filePath) && statSync(filePath).isDirectory()) filePath = join(filePath, 'index.html');
  if (!existsSync(filePath)) {
    if (!extname(decoded)) {
      filePath = join(FRONTEND, 'index.html');
    } else {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
  }
  const ext = extname(filePath).toLowerCase();
  const headers = {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
    'X-Content-Type-Options': 'nosniff'
  };
  if (ext === '.html') {
    headers['Content-Security-Policy'] = [
      "default-src 'self'",
      "script-src 'self' https://unpkg.com https://cdn.jsdelivr.net",
      "style-src 'self' 'unsafe-inline' https://unpkg.com https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: blob: https://unpkg.com https://thumb.wikimedia.org https://upload.wikimedia.org https://*.tile.openstreetmap.org https://tile.openstreetmap.org",
      "connect-src 'self' http://localhost:* http://127.0.0.1:* https://*.supabase.co",
      "frame-ancestors 'none'",
      "base-uri 'self'"
    ].join('; ');
  }
  res.writeHead(200, headers);
  if (req.method === 'HEAD') return res.end();
  createReadStream(filePath).pipe(res);
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 2 * 1024 * 1024) throw new Error('Body too large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || `localhost:${PORT}`}`);
  try {
    if (url.pathname.startsWith('/api') || url.pathname === '/') {
      if (url.pathname === '/' && req.method === 'GET' && !req.headers.accept?.includes('application/json') && !url.search) {
        serveStatic(req, res, '/index.html');
        return;
      }
      const body = ['GET', 'HEAD'].includes(req.method) ? undefined : await readBody(req);
      const headers = new Headers();
      for (const [key, value] of Object.entries(req.headers)) {
        if (Array.isArray(value)) value.forEach((item) => headers.append(key, item));
        else if (value !== undefined) headers.set(key, value);
      }
      const request = new Request(url.toString(), {
        method: req.method,
        headers,
        body: body && body.length ? body : undefined
      });
      const response = await app.fetch(request);
      const responseHeaders = {};
      response.headers.forEach((value, key) => { responseHeaders[key] = value; });
      res.writeHead(response.status, responseHeaders);
      if (req.method === 'HEAD') return res.end();
      const buffer = Buffer.from(await response.arrayBuffer());
      res.end(buffer);
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8', Allow: 'GET, HEAD' });
      return res.end('Method not allowed');
    }
    serveStatic(req, res, url.pathname);
  } catch (error) {
    console.error('[dev] Request failed:', error);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
    }
    res.end(JSON.stringify({ success: false, error: { code: 'DEV_SERVER_ERROR', message: 'Local dev server error.' } }));
  }
});

server.listen(PORT, () => {
  console.log('');
  console.log('  TripWeaver India — local development');
  console.log(`  App:  http://localhost:${PORT}`);
  console.log(`  API:  http://localhost:${PORT}/api/health`);
  console.log(`  Mode: ${app.config.mode.toUpperCase()}${app.config.mode === 'demo' ? ' (in-memory demo store, persisted to .data/)' : ''}`);
  console.log(`  Gemini: ${app.config.gemini.apiKey ? 'configured' : 'not configured — rule-based fallback active'}`);
  console.log('');
});

function shutdown() {
  console.log('\n[dev] Saving demo data and shutting down…');
  try {
    writeFileSync(SNAPSHOT_FILE, JSON.stringify(store.exportSnapshot(), null, 2), 'utf8');
  } catch {
    /* ignore */
  }
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1500).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
