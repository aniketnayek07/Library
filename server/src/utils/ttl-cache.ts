interface CacheEntry<T> {
  value: T;
  expiresAt: number;
  staleUntil: number;
}

export interface CacheMetrics {
  hits: number;
  misses: number;
  staleHits: number;
  sets: number;
  evictions: number;
}

export class TtlCache<T> {
  private readonly entries = new Map<string, CacheEntry<T>>();
  private readonly metrics: CacheMetrics = {
    hits: 0,
    misses: 0,
    staleHits: 0,
    sets: 0,
    evictions: 0,
  };

  constructor(
    private readonly ttlMs: number,
    private readonly now: () => number = () => Date.now(),
    private readonly maxEntries = 250,
    private readonly staleTtlMs = 0,
  ) {}

  get(key: string): T | undefined {
    const entry = this.entries.get(key);
    if (!entry) {
      this.metrics.misses += 1;
      return undefined;
    }

    const now = this.now();

    if (entry.expiresAt <= now) {
      if (entry.staleUntil <= now) {
        this.entries.delete(key);
        this.metrics.evictions += 1;
      }

      this.metrics.misses += 1;
      return undefined;
    }

    this.metrics.hits += 1;
    return entry.value;
  }

  getStale(key: string): T | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;

    const now = this.now();

    if (entry.staleUntil <= now) {
      this.entries.delete(key);
      this.metrics.evictions += 1;
      return undefined;
    }

    this.metrics.staleHits += 1;
    return entry.value;
  }

  set(key: string, value: T): void {
    const now = this.now();

    if (this.entries.size >= this.maxEntries) {
      for (const [entryKey, entry] of this.entries) {
        if (entry.staleUntil <= now) {
          this.entries.delete(entryKey);
          this.metrics.evictions += 1;
        }
      }

      if (this.entries.size >= this.maxEntries) {
        const oldestKey = this.entries.keys().next().value;
        if (oldestKey !== undefined) {
          this.entries.delete(oldestKey);
          this.metrics.evictions += 1;
        }
      }
    }

    this.entries.set(key, {
      value,
      expiresAt: now + this.ttlMs,
      staleUntil: now + this.ttlMs + this.staleTtlMs,
    });
    this.metrics.sets += 1;
  }

  getMetrics(): Readonly<CacheMetrics> {
    return { ...this.metrics };
  }

  clear() {
    this.entries.clear();
    this.metrics.hits = 0;
    this.metrics.misses = 0;
    this.metrics.staleHits = 0;
    this.metrics.sets = 0;
    this.metrics.evictions = 0;
  }
}

export function createCachedLoader<T>(
  cache: TtlCache<T>,
  inFlight: Map<string, Promise<T>>,
) {
  return (key: string, load: () => Promise<T>): Promise<T> => {
    const cached = cache.get(key);
    if (cached !== undefined) return Promise.resolve(cached);

    const pending = inFlight.get(key);
    if (pending) return pending;

    const promise = load()
      .then((value) => {
        cache.set(key, value);
        return value;
      })
      .finally(() => {
        inFlight.delete(key);
      });

    inFlight.set(key, promise);
    return promise;
  };
}
