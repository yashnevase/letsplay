/** Exercise durable refunds and gateway failure without changing booking invariants. */
import { randomUUID } from "node:crypto";
import { MockProvider } from "../../lib/payments/mock";
import { afterAll, expect, it, vi } from "vitest";
import { prisma } from "../../lib/prisma";
import { mutate, requiresDatabase } from "../auth/auth.test-support";
import { withPayment } from "./payment.test-support";

afterAll(() => prisma.$disconnect());

it.runIf(requiresDatabase)(
  "refunds a capture at expiry, releases slots once, and queues no confirmation mail",
  () =>
    withPayment(async (f) => {
      const booking = await f.hold();
      const key = randomUUID();
      const order = await f.order(booking.id, key);
      const proof = f.proof(order);
      await prisma.booking.update({
        where: { id: booking.id },
        data: { holdExpiresAt: new Date() },
      });
      const attempt = vi
        .spyOn(MockProvider.prototype, "refund")
        .mockRejectedValueOnce(new Error("Temporary provider failure"));
      try {
        await f.webhook(proof.rawBody, proof.webhookSignature).expect(200);
        const pending = await f.order(booking.id, key);
        expect(pending).toMatchObject({ status: "refund_pending" });
        expect(pending).not.toHaveProperty("bookingCode");
      } finally {
        attempt.mockRestore();
      }
      await f.webhook(proof.rawBody, proof.webhookSignature).expect(200);
      await f.webhook(proof.rawBody, proof.webhookSignature).expect(200);
      const replay = await f
        .request("verify", proof.callback ?? {})
        .expect(200);
      expect(replay.body.data).toMatchObject({
        status: "refunded",
        refundReason: "HOLD_EXPIRED",
      });
      expect(
        await prisma.booking.findUnique({ where: { id: booking.id } }),
      ).toMatchObject({ status: "expired" });
      expect(
        await prisma.bookingSlot.count({ where: { bookingId: booking.id } }),
      ).toBe(0);
      const refunds = await prisma.refund.findMany({
        where: { payment: { bookingId: booking.id } },
      });
      expect(refunds).toMatchObject([
        {
          amountPaise: order.amountPaise,
          status: "succeeded",
          providerRefundId: expect.any(String),
        },
      ]);
      expect(
        await prisma.emailOutbox.count({
          where: { to: f.owner.email, template: "booking_confirmation" },
        }),
      ).toBe(0);
      const refund = refunds[0]!;
      expect(
        await prisma.auditLog.findMany({
          where: { entityId: refund.id, action: "payment:refund" },
        }),
      ).toMatchObject([
        {
          actorId: null,
          entityType: "refund",
          meta: {
            paymentId: refund.paymentId,
            amountPaise: refund.amountPaise,
            reason: "HOLD_EXPIRED",
          },
        },
      ]);
    }),
);

it.runIf(requiresDatabase)(
  "keeps a decline terminal and refunds the paid order when its booking is cancelled",
  () =>
    withPayment(async (f) => {
      const booking = await f.hold();
      const first = await f.order(booking.id);
      f.proof(first, "failed");
      const decline = await f
        .request("mock/simulate", {
          orderId: first.orderId,
          outcome: "failure",
        })
        .expect(200);
      expect(decline.body.data).toMatchObject({ status: "failed" });
      expect(decline.body.data.callback).toBeUndefined();
      await f
        .request("mock/simulate", {
          orderId: first.orderId,
          outcome: "success",
        })
        .expect(409);
      const second = await f.order(booking.id);
      f.proof(second);
      const captured = await f
        .request("mock/simulate", {
          orderId: second.orderId,
          outcome: "success",
        })
        .expect(200);
      expect(captured.body.data).toMatchObject({
        status: "paid",
        bookingCode: booking.code,
      });
      await f.request("verify", captured.body.data.callback).expect(200);
      await mutate(
        f.client,
        `/bookings/${booking.id}/cancel`,
        f.cookies,
      ).expect(200);
      expect(
        await prisma.payment.findUnique({
          where: { providerOrderId: second.orderId },
        }),
      ).toMatchObject({ status: "refunded" });
      expect(
        await prisma.refund.findMany({
          where: { payment: { bookingId: booking.id } },
        }),
      ).toMatchObject([{ status: "succeeded", reason: "BOOKING_CANCELLED" }]);
    }),
);

it.runIf(requiresDatabase)(
  "refunds a second successful order for an already confirmed booking",
  () =>
    withPayment(async (f) => {
      const booking = await f.hold();
      const first = await f.order(booking.id);
      const second = await f.order(booking.id);
      const winner = f.proof(first);
      const duplicate = f.proof(second);
      await f.webhook(winner.rawBody, winner.webhookSignature).expect(200);
      await f
        .webhook(duplicate.rawBody, duplicate.webhookSignature)
        .expect(200);
      expect(
        await prisma.payment.findUnique({
          where: { providerOrderId: first.orderId },
        }),
      ).toMatchObject({ status: "paid" });
      expect(
        await prisma.payment.findUnique({
          where: { providerOrderId: second.orderId },
        }),
      ).toMatchObject({ status: "refunded" });
      expect(
        await prisma.emailOutbox.count({
          where: { to: f.owner.email, template: "booking_confirmation" },
        }),
      ).toBe(1);
    }),
);

it.runIf(requiresDatabase)(
  "serializes competing simulator outcomes and never returns proof for a declined order",
  () =>
    withPayment(async (f) => {
      const booking = await f.hold();
      const order = await f.order(booking.id);
      const paid = f.proof(order);
      f.proof(order, "failed");
      const [success, failure] = await Promise.all([
        f.request("mock/simulate", {
          orderId: order.orderId,
          outcome: "success",
        }),
        f.request("mock/simulate", {
          orderId: order.orderId,
          outcome: "failure",
        }),
      ]);
      expect(failure.status).toBe(200);
      if (failure.body.data.status === "failed") {
        expect(success.status).toBe(409);
        expect(success.body.data?.callback).toBeUndefined();
        expect(
          await prisma.paymentEvent.count({
            where: { eventId: String(paid.event.eventId) },
          }),
        ).toBe(0);
      } else {
        expect(failure.body.data.status).toBe("paid");
        expect(success.status).toBe(200);
        expect(success.body.data.callback).toBeDefined();
      }
    }),
);
