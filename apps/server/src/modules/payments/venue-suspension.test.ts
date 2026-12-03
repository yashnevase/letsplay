/** A suspended venue cannot accept payment for a previously created hold. */
import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { prisma } from "../../lib/prisma";
import { requiresDatabase } from "../auth/auth.test-support";
import { withPayment } from "./payment.test-support";

it.runIf(requiresDatabase)(
  "declines new checkout and refunds a signed capture after venue suspension",
  () =>
    withPayment(async (f) => {
      const booking = await f.hold();
      const order = await f.order(booking.id);
      const proof = f.proof(order);
      await prisma.venue.update({
        where: { id: f.catalog.venue.id },
        data: { status: "suspended" },
      });

      const next = await f.request(
        "order",
        { purpose: "booking", refId: booking.id },
        randomUUID(),
      );
      const late = await f.webhook(proof.rawBody, proof.webhookSignature);
      expect(next.status).toBe(409);
      expect(late.status).toBe(200);
      const replay = await f
        .request("verify", proof.callback ?? {})
        .expect(200);
      expect(replay.body.data.status).toBe("refunded");
      expect(
        await prisma.booking.findUnique({ where: { id: booking.id } }),
      ).toMatchObject({ status: "expired" });
      expect(
        await prisma.bookingSlot.count({ where: { bookingId: booking.id } }),
      ).toBe(0);
      expect(
        await prisma.emailOutbox.count({
          where: { to: f.owner.email, template: "booking_confirmation" },
        }),
      ).toBe(0);
    }),
);
