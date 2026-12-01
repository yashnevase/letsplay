/** Claim pending or abandoned emails with a lease and reject stale completions. */
import { prisma } from "../../lib/prisma";

const eligible = (now: Date) => ({
  OR: [
    { status: "pending", nextAttemptAt: { lte: now } },
    { status: "sending", claimExpiresAt: { lte: now } },
  ],
});

export async function claimMessage(
  now: Date,
  claimToken: string,
  leaseMs: number,
) {
  const message = await prisma.emailOutbox.findFirst({
    where: eligible(now),
    orderBy: [{ nextAttemptAt: "asc" }, { id: "asc" }],
  });
  if (!message) return;
  const claim = await prisma.emailOutbox.updateMany({
    where: { id: message.id, ...eligible(now) },
    data: {
      status: "sending",
      claimToken,
      claimExpiresAt: new Date(now.getTime() + leaseMs),
      attemptsCount: { increment: 1 },
    },
  });
  if (!claim.count) return;
  return { ...message, claimToken, attemptsCount: message.attemptsCount + 1 };
}

export async function finishMessage(
  id: string,
  claimToken: string,
  retry?: { at: Date; final: boolean },
) {
  await prisma.emailOutbox.updateMany({
    where: { id, status: "sending", claimToken },
    data: {
      claimExpiresAt: null,
      claimToken: null,
      status: retry ? (retry.final ? "failed" : "pending") : "sent",
      nextAttemptAt: retry?.at,
      lastError: retry ? "DELIVERY_FAILED" : null,
      payload: !retry || retry.final ? {} : undefined,
    },
  });
}
