/** Poll the durable queue outside the HTTP server request lifecycle. */
import { logger } from "../lib/logger";
import { smtpMailer } from "../lib/mailer/smtp";
import { deliverNext } from "../modules/outbox/service";

export function startEmailOutbox() {
  const mailer = smtpMailer();
  let active: Promise<void> | undefined;
  const timer = setInterval(() => {
    if (active) return;
    active = deliverNext(mailer)
      .catch(() => {
        logger.warn("email outbox poll failed");
      })
      .finally(() => {
        active = undefined;
      });
  }, 1_000).unref();
  return async () => {
    clearInterval(timer);
    await active;
  };
}
