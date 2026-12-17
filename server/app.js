import crypto from 'node:crypto';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { config } from './config.js';
import { AppError, notFoundError } from './errors.js';
import { attachUser } from './middleware/auth.js';
import { apiLimiter } from './middleware/rate-limits.js';
import authRoutes from './routes/auth.js';
import configRoutes from './routes/config.js';
import healthRoutes from './routes/health.js';
import itineraryRoutes from './routes/itineraries.js';
import routePlannerRoutes from './routes/route-planner.js';
import sharedRoutes from './routes/shared.js';
import tripRoutes from './routes/trips.js';

function requestContext(req, res, next) {
  const incoming = req.get('x-request-id');
  req.id =
    incoming && /^[a-zA-Z0-9._-]{1,100}$/.test(incoming) ? incoming : crypto.randomUUID();
  res.setHeader('X-Request-Id', req.id);
  const startedAt = Date.now();
  res.on('finish', () => {
    if (req.path.startsWith('/api')) {
      console.log(
        `[api] ${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - startedAt}ms`
      );
    }
  });
  next();
}

function verifyRequestOrigin(req, _res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();

  const origin = req.get('origin');
  if (!origin) return next();

  const normalized = origin.replace(/\/+$/, '');
  const requestOrigin = `${req.protocol}://${req.get('host')}`;
  if (normalized === config.appOrigin || normalized === requestOrigin) {
    return next();
  }

  return next(
    new AppError(403, 'ORIGIN_NOT_ALLOWED', 'This request origin is not allowed.')
  );
}

export function securityHeaders() {
  const authDomain = config.firebase.web.authDomain;
  const frameSources = [
    "'self'",
    'https://accounts.google.com',
    'https://*.firebaseapp.com',
    'https://*.google.com'
  ];
  if (authDomain) frameSources.push(`https://${authDomain}`);

  return helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        baseUri: ["'self'"],
        fontSrc: ["'self'", 'data:'],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        imgSrc: [
          "'self'",
          'data:',
          'https://*.googleusercontent.com',
          'https://www.gstatic.com',
          'https://*.tile.openstreetmap.org',
          'https://tile.openstreetmap.org'
        ],
        objectSrc: ["'none'"],
        scriptSrc: ["'self'", 'https://www.gstatic.com', 'https://apis.google.com'],
        styleSrc: ["'self'", "'unsafe-inline'"],
        connectSrc: [
          "'self'",
          'https://*.googleapis.com',
          'https://*.firebaseapp.com',
          'https://accounts.google.com'
        ],
        frameSrc: frameSources,
        mediaSrc: ["'self'"],
        workerSrc: ["'self'"],
        manifestSrc: ["'self'"],
        upgradeInsecureRequests: config.isProduction ? [] : null
      }
    },
    crossOriginEmbedderPolicy: false,
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    crossOriginResourcePolicy: { policy: 'same-origin' },
    hsts: config.isProduction ? { maxAge: 15552000, includeSubDomains: true } : false,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' }
  });
}

export function createApp() {
  const app = express();

  if (config.trustProxy !== false) app.set('trust proxy', config.trustProxy);
  app.disable('x-powered-by');

  app.use(requestContext);
  app.use(securityHeaders());
  app.use((_req, res, next) => {
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });
  app.use(express.json({ limit: '128kb' }));
  app.use(cookieParser());

  app.use('/api', apiLimiter);
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.use('/api', verifyRequestOrigin);

  app.use('/api/config', configRoutes);
  app.use('/api/health', healthRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/itineraries', attachUser, itineraryRoutes);
  app.use('/api/route-planner', attachUser, routePlannerRoutes);
  app.use('/api/trips', attachUser, tripRoutes);
  app.use('/api/shared', sharedRoutes);

  app.use('/api', (req, _res, next) => {
    next(notFoundError(`No API route matches ${req.method} ${req.originalUrl}.`));
  });

  app.get('/', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(config.publicDir, 'index.html'));
  });

  app.get('/shared/:publicId', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(config.publicDir, 'shared.html'));
  });

  app.use(
    express.static(config.publicDir, {
      index: false,
      extensions: ['html'],
      setHeaders(res, filePath) {
        const extension = path.extname(filePath).toLowerCase();
        if (
          config.isProduction &&
          ['.css', '.js', '.svg', '.png', '.webp', '.woff2'].includes(extension)
        ) {
          res.setHeader('Cache-Control', 'public, max-age=300');
        } else {
          res.setHeader('Cache-Control', 'no-cache');
        }
      }
    })
  );

  app.use((_req, res) => {
    res.status(404).sendFile(path.join(config.publicDir, '404.html'));
  });

  app.use(errorHandler);
  return app;
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  let status = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'Something went wrong. Please try again.';
  let fields;

  if (error instanceof AppError) {
    status = error.status;
    code = error.code;
    message = error.message;
    fields = error.details;
  } else if (error?.type === 'entity.too.large') {
    status = 413;
    code = 'PAYLOAD_TOO_LARGE';
    message = 'The request is too large.';
  } else if (error instanceof SyntaxError && error?.status === 400 && 'body' in error) {
    status = 400;
    code = 'INVALID_JSON';
    message = 'The request body is not valid JSON.';
  } else {
    console.error(`[error:${req.id}]`, error);
  }

  const payload = {
    error: {
      code,
      message,
      ...(fields ? { fields } : {}),
      requestId: req.id
    }
  };

  if (req.path.startsWith('/api')) {
    return res.status(status).json(payload);
  }

  if (status === 404) {
    return res.status(404).sendFile(path.join(config.publicDir, '404.html'));
  }

  return res.status(status).sendFile(path.join(config.publicDir, '500.html'));
}
