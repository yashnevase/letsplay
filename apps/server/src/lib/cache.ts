/** Per-process advisory cache with bounded LRU storage. */
export interface Cache<Value> {
  get(key: string): Value | undefined;
  set(key: string, value: Value, ttlMs: number): void;
  del(key: string): void;
  wrap(key: string, ttlMs: number, load: () => Promise<Value>): Promise<Value>;
}

/** Create an isolated cache for read paths. */
export function createCache<Value>(
  capacity = 256,
  now = Date.now,
): Cache<Value> {
  const entries = new Map<string, { value: Value; expiresAt: number }>();
  const pending = new Map<string, Promise<Value>>();
  const cache: Cache<Value> = {
    get(key) {
      const entry = entries.get(key);
      if (!entry) return undefined;
      entries.delete(key);
      if (entry.expiresAt <= now()) return undefined;
      entries.set(key, entry);
      return entry.value;
    },
    set(key, value, ttlMs) {
      pending.delete(key);
      entries.delete(key);
      entries.set(key, { value, expiresAt: now() + ttlMs });
      const oldest = entries.keys().next().value;
      if (entries.size > capacity && oldest !== undefined)
        entries.delete(oldest);
    },
    del(key) {
      pending.delete(key);
      entries.delete(key);
    },
    async wrap(key, ttlMs, load) {
      const existing = cache.get(key);
      if (existing !== undefined) return existing;
      const inFlight = pending.get(key);
      if (inFlight) return inFlight;
      if (pending.size >= capacity) return load();

      const result = Promise.resolve()
        .then(load)
        .then((value) => {
          // A newer request or an explicit invalidation can supersede this read.
          if (pending.get(key) === result) cache.set(key, value, ttlMs);
          return value;
        })
        .finally(() => {
          if (pending.get(key) === result) pending.delete(key);
        });
      pending.set(key, result);
      return result;
    },
  };
  return cache;
}
