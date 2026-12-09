// ============================================================================
// ANNOTATED: server/src/utils/ttl-cache.ts
// This file provides a small time-limited cache.
// ============================================================================

// Describe one cache entry.
interface CacheEntry<T> {
  // The stored value.
  value: T;

  // When the value stops being fresh.
  expiresAt: number;

  // When the value is removed completely.
  staleUntil: number;
}

// Describe the cache statistics.
export interface CacheMetrics {
  // Number of fresh hits.
  hits: number;

  // Number of misses.
  misses: number;

  // Number of times stale data was returned.
  staleHits: number;

  // Number of values stored.
  sets: number;

  // Number of values removed.
  evictions: number;
}

// A cache that removes values after a time limit.
export class TtlCache<T> {
  // The internal map from key to entry.
  private readonly entries = new Map<string, CacheEntry<T>>();

  // The statistics object.
  private readonly metrics: CacheMetrics = {
    hits: 0,
    misses: 0,
    staleHits: 0,
    sets: 0,
    evictions: 0,
  };

  // Configure the cache when it is created.
  constructor(
    // How long a value stays fresh.
    private readonly ttlMs: number,

    // A clock function, injectable for tests.
    private readonly now: () => number = () => Date.now(),

    // The maximum number of entries.
    private readonly maxEntries = 250,

    // How long expired values remain available as a fallback.
    private readonly staleTtlMs = 0,
  ) {}

  // Read a fresh value.
  get(key: string): T | undefined {
    // Look up the entry.
    const entry = this.entries.get(key);

    // If there is no entry, count a miss.
    if (!entry) {
      this.metrics.misses += 1;
      return undefined;
    }

    // Get the current time.
    const now = this.now();

    // If the entry is expired...
    if (entry.expiresAt <= now) {
      // If it is also past its stale window, delete it.
      if (entry.staleUntil <= now) {
        this.entries.delete(key);
        this.metrics.evictions += 1;
      }

      // Expired data is not a fresh hit.
      this.metrics.misses += 1;
      return undefined;
    }

    // Count a fresh hit and return the value.
    this.metrics.hits += 1;
    return entry.value;
  }

  // Read a stale value as a fallback.
  getStale(key: string): T | undefined {
    // Look up the entry.
    const entry = this.entries.get(key);

    // If there is no entry, return nothing.
    if (!entry) return undefined;

    // Get the current time.
    const now = this.now();

    // If it is past the stale window, delete it.
    if (entry.staleUntil <= now) {
      this.entries.delete(key);
      this.metrics.evictions += 1;
      return undefined;
    }

    // Count a stale hit and return the value.
    this.metrics.staleHits += 1;
    return entry.value;
  }

  // Store a value.
  set(key: string, value: T): void {
    // Get the current time.
    const now = this.now();

    // If the cache is full, make room.
    if (this.entries.size >= this.maxEntries) {
      // First remove entries that are completely expired.
      for (const [entryKey, entry] of this.entries) {
        if (entry.staleUntil <= now) {
          this.entries.delete(entryKey);
          this.metrics.evictions += 1;
        }
      }

      // If it is still full, remove the oldest inserted key.
      if (this.entries.size >= this.maxEntries) {
        const oldestKey = this.entries.keys().next().value;
        if (oldestKey !== undefined) {
          this.entries.delete(oldestKey);
          this.metrics.evictions += 1;
        }
      }
    }

    // Store the value with its fresh and stale deadlines.
    this.entries.set(key, {
      value,
      expiresAt: now + this.ttlMs,
      staleUntil: now + this.ttlMs + this.staleTtlMs,
    });

    // Count the write.
    this.metrics.sets += 1;
  }

  // Return a copy of the metrics.
  getMetrics(): Readonly<CacheMetrics> {
    return { ...this.metrics };
  }

  // Empty the cache and reset the metrics.
  clear() {
    this.entries.clear();
    this.metrics.hits = 0;
    this.metrics.misses = 0;
    this.metrics.staleHits = 0;
    this.metrics.sets = 0;
    this.metrics.evictions = 0;
  }
}

// Wrap a cache so simultaneous requests share one load.
export function createCachedLoader<T>(
  // The cache to read from and write to.
  cache: TtlCache<T>,

  // A map of requests that are currently running.
  inFlight: Map<string, Promise<T>>,
) {
  // Return the loader function.
  return (key: string, load: () => Promise<T>): Promise<T> => {
    // First try the fresh cache.
    const cached = cache.get(key);
    if (cached !== undefined) return Promise.resolve(cached);

    // If the same key is already loading, reuse that promise.
    const pending = inFlight.get(key);
    if (pending) return pending;

    // Otherwise start the load.
    const promise = load()
      .then((value) => {
        // Store the successful result.
        cache.set(key, value);
        return value;
      })
      .finally(() => {
        // Remove it from the in-flight map when done.
        inFlight.delete(key);
      });

    // Remember the running promise.
    inFlight.set(key, promise);

    // Return it to the caller.
    return promise;
  };
}
