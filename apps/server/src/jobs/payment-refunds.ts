/** Replay durable refund intent after crashes, without holding a transaction during provider calls. */
import { REFUND_POLL_MS } from "../constants/payment";
import { logger } from "../lib/logger";
import { sweepRefunds } from "../modules/payments/refund-service";

export function startPaymentRefunds() {
  let active: Promise<void> | undefined;
  const timer = setInterval(() => {
    if (active) return;
    active = sweepRefunds()
      .catch(() => {
        logger.warn("test refund poll failed");
      })
      .finally(() => {
        active = undefined;
      });
  }, REFUND_POLL_MS).unref();
  return async () => {
    clearInterval(timer);
    await active;
  };
}
