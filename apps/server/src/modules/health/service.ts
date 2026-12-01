/** Separate health policy from transport and the database driver. */
import { performance } from "node:perf_hooks";
import { AppError } from "../../lib/app-error";
import { pingDatabase } from "./repository";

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
        version: "0.1.0",
        uptime: Math.floor(performance.now() / 1000),
      };
    },
  };
}
