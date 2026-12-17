/**
 * Small in-memory TTL cache with in-flight de-duplication.
 *
 * Upstream routing and geocoding services are shared public resources, so
 * every external response is cached and concurrent identical lookups share
 * one request. The cache is per-process; restarting the server clears it.
 */
export class TtlCache {
  constructor({ ttlMs, maxEntries = 500, name = 'cache' }) {
    this.ttlMs = ttlMs;
    this.maxEntries = maxEntries;
    this.name = name;
    this.entries = new Map();
    this.inflight = new Map();
  }

  get(key) {
    const hit = this.entries.get(key);
    if (!hit) return undefined;
    if (hit.expiresAt <= Date.now()) {
      this.entries.delete(key);
      return undefined;
    }
    // Refresh insertion order so the least recently used entry is evicted first.
    this.entries.delete(key);
    this.entries.set(key, hit);
    return hit.value;
  }

  set(key, value) {
    this.entries.delete(key);
    this.entries.set(key, { value, expiresAt: Date.now() + this.ttlMs });
    while (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      this.entries.delete(oldest);
    }
  }

  async getOrLoad(key, loader) {
    const cached = this.get(key);
    if (cached !== undefined) return cached;

    const pending = this.inflight.get(key);
    if (pending) return pending;

    const promise = Promise.resolve()
      .then(loader)
      .then((value) => {
        this.set(key, value);
        return value;
      })
      .finally(() => {
        this.inflight.delete(key);
      });

    this.inflight.set(key, promise);
    return promise;
  }

  clear() {
    this.entries.clear();
    this.inflight.clear();
  }
}
