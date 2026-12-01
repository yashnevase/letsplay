/** Verify durable mail handoff, retry and clearing of nonce payloads. */
import { afterAll, expect, it } from "vitest";
import { opaqueToken } from "../../lib/credentials";
import { prisma } from "../../lib/prisma";
import { deliverNext } from "./service";

afterAll(() => prisma.$disconnect());

it.runIf(process.env.RUN_DATABASE_TESTS === "true")(
  "retries an SMTP failure and clears the payload after delivery",
  async () => {
    const record = await prisma.emailOutbox.create({
      data: {
        to: "outbox-test@fixture.test",
        template: "verify_email",
        payload: { nonce: opaqueToken() },
        nextAttemptAt: new Date(0),
      },
    });
    try {
      await deliverNext({
        send: async () => {
          throw new Error("SMTP temporarily unavailable");
        },
      });
      const retry = await prisma.emailOutbox.findUniqueOrThrow({
        where: { id: record.id },
      });
      expect(retry).toMatchObject({
        status: "pending",
        attemptsCount: 1,
        lastError: "DELIVERY_FAILED",
      });
      expect(retry.nextAttemptAt.getTime()).toBeGreaterThan(Date.now());
      await prisma.emailOutbox.update({
        where: { id: record.id },
        data: {
          status: "sending",
          claimToken: "expired",
          claimExpiresAt: new Date(0),
          nextAttemptAt: new Date(0),
        },
      });
      const sent: string[] = [];
      await deliverNext({
        send: async (message) => {
          sent.push(message.id);
          expect(message.text).toContain("/verify-email#token=");
        },
      });
      expect(sent).toEqual([record.id]);
      expect(
        await prisma.emailOutbox.findUniqueOrThrow({
          where: { id: record.id },
        }),
      ).toMatchObject({
        status: "sent",
        attemptsCount: 2,
        claimToken: null,
        payload: {},
      });
    } finally {
      await prisma.emailOutbox.delete({ where: { id: record.id } });
    }
  },
);
