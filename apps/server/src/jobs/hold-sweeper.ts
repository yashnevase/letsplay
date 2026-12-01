/** Poll stale holds without overlapping callbacks on this process. */
import { HOLD_SWEEP_INTERVAL_MS } from "../constants/booking";
import { logger } from "../lib/logger";
import { bookingService } from "../modules/bookings/service";

export function startHoldSweeper() {
  let active: Promise<void> | undefined;
  const timer = setInterval(() => {
    if (active) return;
    active = bookingService
      .sweep()
      .then((count) => {
        if (count) logger.info({ count }, "expired booking holds");
      })
      .catch(() => {
        logger.warn("hold sweep failed");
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
