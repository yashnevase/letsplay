/** Separate health policy from transport and the database driver. */
import { performance } from "node:perf_hooks";
import { createRequire } from "node:module";
import { AppError } from "../../lib/app-error";
import { pingDatabase } from "./repository";

const { version } = createRequire(__filename)(
  "../../../../../package.json",
) as { version: string };

/** Construct probe operations with an injectable connectivity check. */
export function createHealthService(ping = pingDatabase) {
  async function ready() {
    try {
      await ping();
    } catch {
      throw new AppError("UNAVAILABLE", 503, "Database unavailable", {
        db: "unavailable",
      });
    }
    return { status: "ok", db: "up" } as const;
  }
  return {
    ready,
    async health() {
      return {
        ...(await ready()),
        version,
        uptime: Math.floor(performance.now() / 1000),
      };
    },
  };
}
