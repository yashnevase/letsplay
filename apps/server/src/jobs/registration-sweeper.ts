/** Schedule bounded expiry work and wait for the active batch during shutdown. */
import { HOLD_SWEEP_INTERVAL_MS } from "../constants/booking";
import { logger } from "../lib/logger";
import { sweepRegistrations } from "../modules/tournaments/service";

/** Start polling for expired registration reservations. */
export function startRegistrationSweeper() {
  let active: Promise<void> | undefined;
  const timer = setInterval(() => {
    if (active) return;
    active = sweepRegistrations()
      .then((count) => {
        if (count) logger.info({ count }, "expired registration holds");
      })
      .catch(() => {
        logger.warn("registration sweep failed");
      })
      .finally(() => {
        active = undefined;
      });
  }, HOLD_SWEEP_INTERVAL_MS).unref();
  return async () => {
    clearInterval(timer);
    await active;
  };
}
