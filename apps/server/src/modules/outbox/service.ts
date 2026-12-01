/** Advance one durable mail job, with at-least-once delivery by design. */
import { opaqueToken } from "../../lib/credentials";
import type { Mailer } from "../../lib/mailer/smtp";
import { renderMail } from "../../lib/mailer/templates";
import { claimMessage, finishMessage } from "./repository";

const leaseMs = 120_000;
const maxAttempts = 8;
const maxRetryMs = 3_600_000;

export async function deliverNext(mailer: Mailer) {
  const token = opaqueToken();
  const message = await claimMessage(new Date(), token, leaseMs);
  if (!message) return;
  try {
    await mailer.send({
      id: message.id,
      to: message.to,
      ...renderMail(message.template, message.payload),
    });
  } catch {
    const delay = Math.min(
      maxRetryMs,
      30_000 * 2 ** (message.attemptsCount - 1),
    );
    await finishMessage(message.id, token, {
      at: new Date(Date.now() + delay),
      final: message.attemptsCount >= maxAttempts,
    });
    return;
  }
  await finishMessage(message.id, token);
}
