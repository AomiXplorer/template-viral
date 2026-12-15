/**
 * A bounded TTL LRU. Two jobs: keep hot catalog reads off the CPU, and prove a
 * hard ceiling on memory so a burst of distinct keys can never grow the heap
 * until the function OOMs. `maxEntries` is the cap; the sweep keeps it honest.
 */
interface Entry<V> {
  value: V;
  expires: number;
}

export class LruCache<V> {
  private map = new Map<string, Entry<V>>();
  private readonly maxEntries: number;
  private readonly defaultTtlMs: number;

  constructor(maxEntries = 500, defaultTtlMs = 60_000) {
    this.maxEntries = maxEntries;
    this.defaultTtlMs = defaultTtlMs;
  }

  get(key: string): V | undefined {
    const hit = this.map.get(key);
    if (!hit) return undefined;
    if (hit.expires < Date.now()) {
      this.map.delete(key);
      return undefined;
    }
    // Refresh recency: delete + set moves the key to the tail.
    this.map.delete(key);
    this.map.set(key, hit);
    return hit.value;
  }

  set(key: string, value: V, ttlMs = this.defaultTtlMs): void {
    if (this.map.size >= this.maxEntries) {
      const oldest = this.map.keys().next();
      if (!oldest.done) this.map.delete(oldest.value);
    }
    this.map.set(key, { value, expires: Date.now() + ttlMs });
  }

  delete(key: string): void {
    this.map.delete(key);
  }

  clear(): void {
    this.map.clear();
  }

  get size(): number {
    return this.map.size;
  }

  stats() {
    return { entries: this.map.size, maxEntries: this.maxEntries };
  }
}

/** Memoise an async producer behind a shared LRU, collapsing concurrent misses. */
export function memoizeAsync<K extends string, V>(
  cache: LruCache<V>,
  ttlMs: number,
): (key: K, producer: () => Promise<V>) => Promise<V> {
  const inflight = new Map<string, Promise<V>>();
  return async (key, producer) => {
    const cached = cache.get(key);
    if (cached !== undefined) return cached;
    const running = inflight.get(key);
    if (running) return running;
    const promise = producer()
      .then((value) => {
        cache.set(key, value, ttlMs);
        return value;
      })
      .finally(() => {
        inflight.delete(key);
      });
    inflight.set(key, promise);
    return promise;
  };
}

export const catalogCache = new LruCache<unknown>(800, 120_000);
export const shortCache = new LruCache<unknown>(400, 15_000);
