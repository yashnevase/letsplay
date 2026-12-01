/** Bound per-instance login backoff without retaining raw account identifiers. */
import { createCache } from "../../lib/cache";
import { AppError } from "../../lib/app-error";
import { tokenHash } from "../../lib/credentials";

const attempts = createCache<{ failures: number; nextAt: number }>(4_096);
const retentionMs = 15 * 60_000;
const maxDelayMs = 60_000;

export function loginBackoff(email: string, client: string) {
  const key = tokenHash(client + ":" + email);
  return {
    check() {
      if ((attempts.get(key)?.nextAt ?? 0) > Date.now())
        throw new AppError("RATE_LIMITED", 429, "Try again later");
    },
    fail() {
      const failures = (attempts.get(key)?.failures ?? 0) + 1;
      const delay =
        failures < 3 ? 0 : Math.min(maxDelayMs, 1_000 * 2 ** (failures - 3));
      attempts.set(key, { failures, nextAt: Date.now() + delay }, retentionMs);
    },
    clear: () => attempts.del(key),
  };
}
