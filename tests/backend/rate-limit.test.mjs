/* TripWeaver India — rate limiter tests */

import assert from 'node:assert';
import { describe, it } from 'node:test';
import { RateLimiter, RATE_LIMITS, effectiveLimit, DEVELOPMENT_MULTIPLIER } from '../../backend/src/http/rate-limit.js';

describe('rate limiting', () => {
  it('allows a full burst, then denies with a short retry window', () => {
    let now = 0;
    const limiter = new RateLimiter({ now: () => now });
    const limit = { max: 3, windowMs: 60_000 };

    assert.strictEqual(limiter.check('ip:read', limit).allowed, true);
    assert.strictEqual(limiter.check('ip:read', limit).allowed, true);
    assert.strictEqual(limiter.check('ip:read', limit).allowed, true);

    const denied = limiter.check('ip:read', limit);
    assert.strictEqual(denied.allowed, false);
    assert.strictEqual(denied.remaining, 0);
    assert.ok(denied.retryAfter >= 1 && denied.retryAfter <= 21, `retryAfter was ${denied.retryAfter}`);

    // One token refills after windowMs / max = 20 seconds.
    now = 20_000;
    assert.strictEqual(limiter.check('ip:read', limit).allowed, true);
  });

  it('keeps buckets independent per key and limit class', () => {
    const limiter = new RateLimiter({ now: () => 0 });
    const limit = { max: 1, windowMs: 60_000 };
    assert.strictEqual(limiter.check('a:read', limit).allowed, true);
    assert.strictEqual(limiter.check('a:read', limit).allowed, false);
    assert.strictEqual(limiter.check('b:read', limit).allowed, true);
    assert.strictEqual(limiter.check('a:write', limit).allowed, true);
  });

  it('uses the production limits in production and a larger allowance in development', () => {
    assert.strictEqual(effectiveLimit('read', true).max, RATE_LIMITS.read.max);
    assert.strictEqual(effectiveLimit('read', false).max, RATE_LIMITS.read.max * DEVELOPMENT_MULTIPLIER);
    assert.ok(effectiveLimit('read', false).max >= 1000);
  });

  it('resets after the window has fully elapsed', () => {
    let now = 0;
    const limiter = new RateLimiter({ now: () => now });
    const limit = { max: 2, windowMs: 1_000 };
    assert.strictEqual(limiter.check('k', limit).allowed, true);
    assert.strictEqual(limiter.check('k', limit).allowed, true);
    assert.strictEqual(limiter.check('k', limit).allowed, false);
    now = 60_000;
    assert.strictEqual(limiter.check('k', limit).allowed, true);
  });

  it('cleans up stale buckets', () => {
    let now = 0;
    const limiter = new RateLimiter({ now: () => now, staleMs: 100 });
    limiter.check('old', { max: 5, windowMs: 1_000 });
    assert.strictEqual(limiter.buckets.size, 1);
    now = 1_000;
    limiter.cleanup();
    assert.strictEqual(limiter.buckets.size, 0);
  });
});
