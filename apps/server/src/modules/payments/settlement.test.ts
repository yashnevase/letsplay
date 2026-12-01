/** Verify signatures, exact raw-body handling, and both provider delivery orders. */
import { randomUUID } from "node:crypto";
import { afterAll, expect, it } from "vitest";
import { createApp } from "../../app";
import { prisma } from "../../lib/prisma";
import {
  api,
  createUser,
  login,
  mutate,
  requiresDatabase,
  uniqueEmail,
} from "../auth/auth.test-support";
import { withPayment } from "./payment.test-support";

afterAll(() => prisma.$disconnect());

it("hides the simulator for non-mock deployments before parsing or authentication", async () => {
  await api(createApp(undefined, null))
    .post("/api/v1/payments/mock/simulate")
    .set("Content-Type", "application/json")
    .send("{")
    .expect(404);
  await api()
    .post("/api/v1/payments/order")
    .send({ purpose: "booking", refId: "01M8RM8Y7H68D6A7CNX2AENSQR" })
    .expect(401);
});

it.runIf(requiresDatabase).each(["verify", "webhook"] as const)(
  "settles only once when %s arrives first",
  (first) =>
    withPayment(async (f) => {
      const booking = await f.hold();
      const key = randomUUID();
      const order = await f.order(booking.id, key);
      expect(await f.order(booking.id, key)).toEqual(order);
      expect(order).toMatchObject({
        amountPaise: booking.amountPaise,
        provider: "mock",
      });
      const proof = f.proof(order);
      if (!proof.callback) throw new Error("Missing callback");
      const verify = () =>
        f.request("verify", proof.callback ?? {}).expect(200);
      const webhook = () =>
        f.webhook(proof.rawBody, proof.webhookSignature).expect(200);
      if (first === "verify") {
        await verify();
        await webhook();
      } else {
        await webhook();
        await verify();
      }
      await webhook();
      await verify();
      expect(
        await prisma.paymentEvent.count({
          where: { eventId: String(proof.event.eventId) },
        }),
      ).toBe(1);
      expect(
        await prisma.booking.findUnique({ where: { id: booking.id } }),
      ).toMatchObject({ status: "confirmed" });
      expect(
        await prisma.payment.findUnique({
          where: { providerOrderId: order.orderId },
        }),
      ).toMatchObject({ status: "paid" });
      expect(
        await prisma.emailOutbox.count({
          where: { to: f.owner.email, template: "booking_confirmation" },
        }),
      ).toBe(1);
      expect(
        await prisma.refund.count({
          where: { payment: { bookingId: booking.id } },
        }),
      ).toBe(0);
    }),
);

it.runIf(requiresDatabase)(
  "rejects tampered checkout input and correctly signed events with the wrong amount",
  () =>
    withPayment(async (f) => {
      const booking = await f.hold();
      await f
        .request(
          "order",
          { purpose: "booking", refId: booking.id, amountPaise: 1 },
          randomUUID(),
        )
        .expect(400);
      const order = await f.order(booking.id);
      const proof = f.proof(order);
      if (!proof.callback) throw new Error("Missing callback");
      await f
        .request("verify", { ...proof.callback, signature: "a".repeat(64) })
        .expect(400);
      await f
        .request("verify", { ...proof.callback, paymentId: "altered" })
        .expect(400);
      await f
        .request("verify", { ...proof.callback, amountPaise: 1 })
        .expect(400);
      await f
        .webhook(
          Buffer.concat([proof.rawBody, Buffer.from(" ")]),
          proof.webhookSignature,
        )
        .expect(400);
      await f.signedEvent({ ...proof.event, amountPaise: 1 }).expect(400);
      expect(
        await prisma.payment.findUnique({
          where: { providerOrderId: order.orderId },
        }),
      ).toMatchObject({ status: "created" });
      expect(
        await prisma.booking.findUnique({ where: { id: booking.id } }),
      ).toMatchObject({ status: "held" });
      expect(
        await prisma.paymentEvent.count({
          where: { eventId: String(proof.event.eventId) },
        }),
      ).toBe(0);
    }),
);

it.runIf(requiresDatabase)(
  "keeps owned orders private and rejects browser writes without CSRF",
  () =>
    withPayment(async (f) => {
      const stranger = await createUser(uniqueEmail());
      try {
        const { cookies } = await login(f.client, stranger.email);
        const booking = await f.hold();
        const order = await f.order(booking.id);
        const proof = f.proof(order);
        const create = { purpose: "booking", refId: booking.id };
        await mutate(f.client, "/payments/order", cookies, create)
          .set("Idempotency-Key", randomUUID())
          .expect(404);
        await mutate(
          f.client,
          "/payments/verify",
          cookies,
          proof.callback ?? {},
        ).expect(404);
        await mutate(f.client, "/payments/mock/simulate", cookies, {
          orderId: order.orderId,
          outcome: "success",
        }).expect(404);
        await f
          .request("verify", proof.callback ?? {})
          .set("X-CSRF-Token", "invalid")
          .expect(403);
        await f.client
          .post("/api/v1/payments/verify")
          .send(proof.callback ?? {})
          .expect(401);
        await f.client
          .post("/api/v1/payments/mock/simulate")
          .send({ orderId: order.orderId, outcome: "success" })
          .expect(401);
      } finally {
        await prisma.refreshToken.deleteMany({
          where: { userId: stranger.id },
        });
        await prisma.user.delete({ where: { id: stranger.id } });
      }
    }),
);
