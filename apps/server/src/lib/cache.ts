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
      entries.delete(key);
      entries.set(key, { value, expiresAt: now() + ttlMs });
      const oldest = entries.keys().next().value;
      if (entries.size > capacity && oldest !== undefined)
        entries.delete(oldest);
    },
    del(key) {
      entries.delete(key);
    },
    async wrap(key, ttlMs, load) {
      const existing = cache.get(key);
      if (existing !== undefined) return existing;
      const value = await load();
      cache.set(key, value, ttlMs);
      return value;
    },
  };
  return cache;
}
