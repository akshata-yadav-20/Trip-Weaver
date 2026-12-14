/* Per-client token-bucket rate limiting.
 *
 * A fixed-window counter can lock a user out for the rest of the minute after a
 * short burst. This bucket refills continuously, so a 429 clears in about a
 * second instead of forcing the user to wait up to 60 seconds.
 *
 * Development uses a 10x allowance so browser suites and rapid local navigation
 * do not exhaust the limits that production clients share. Production keeps the
 * documented limits.
 */

export const RATE_LIMITS = Object.freeze({
  read: { max: 600, windowMs: 60_000 },
  write: { max: 120, windowMs: 60_000 },
  auth: { max: 20, windowMs: 60_000 },
  ai: { max: 15, windowMs: 60_000 },
  places: { max: 30, windowMs: 60_000 },
  weather: { max: 120, windowMs: 60_000 },
  redirect: { max: 60, windowMs: 60_000 }
});

export const DEVELOPMENT_MULTIPLIER = 10;

export function effectiveLimit(name, isProduction = true) {
  const base = RATE_LIMITS[name] || RATE_LIMITS.read;
  return {
    name,
    max: base.max * (isProduction ? 1 : DEVELOPMENT_MULTIPLIER),
    windowMs: base.windowMs
  };
}

export class RateLimiter {
  constructor({ now = () => Date.now(), maxBuckets = 5000, staleMs = 10 * 60_000 } = {}) {
    this.buckets = new Map();
    this.now = now;
    this.maxBuckets = maxBuckets;
    this.staleMs = staleMs;
  }

  check(key, limit) {
    const now = this.now();
    const refillPerMs = limit.max / limit.windowMs;
    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = { tokens: limit.max, updatedAt: now };
      this.buckets.set(key, bucket);
    } else {
      const elapsed = Math.max(0, now - bucket.updatedAt);
      bucket.tokens = Math.min(limit.max, bucket.tokens + elapsed * refillPerMs);
      bucket.updatedAt = now;
    }

    if (bucket.tokens < 1) {
      const retryAfter = Math.max(1, Math.ceil((1 - bucket.tokens) / refillPerMs / 1000));
      return { allowed: false, remaining: 0, retryAfter };
    }

    bucket.tokens -= 1;
    if (this.buckets.size > this.maxBuckets) this.cleanup(now);
    return { allowed: true, remaining: Math.floor(bucket.tokens), retryAfter: 0 };
  }

  cleanup(now = this.now()) {
    for (const [key, bucket] of this.buckets) {
      if (now - bucket.updatedAt > this.staleMs) this.buckets.delete(key);
    }
  }

  clear() {
    this.buckets.clear();
  }
}

export const rateLimiter = new RateLimiter();
