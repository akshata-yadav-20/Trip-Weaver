import { rateLimit } from 'express-rate-limit';

function rateLimitHandler(_req, res) {
  res.status(429).json({
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many requests. Please wait a little and try again.'
    }
  });
}

const sharedOptions = {
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: rateLimitHandler
};

export const apiLimiter = rateLimit({
  ...sharedOptions,
  windowMs: 15 * 60 * 1000,
  limit: 300
});

export const authLimiter = rateLimit({
  ...sharedOptions,
  windowMs: 15 * 60 * 1000,
  limit: 30,
  message: 'Too many sign-in attempts.'
});

export const generateLimiter = rateLimit({
  ...sharedOptions,
  windowMs: 60 * 60 * 1000,
  limit: 10
});

export const writeLimiter = rateLimit({
  ...sharedOptions,
  windowMs: 15 * 60 * 1000,
  limit: 60
});

export const placeSearchLimiter = rateLimit({
  ...sharedOptions,
  windowMs: 15 * 60 * 1000,
  limit: 180
});

export const routePlanLimiter = rateLimit({
  ...sharedOptions,
  windowMs: 15 * 60 * 1000,
  limit: 40
});
