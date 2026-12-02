/** Use the same signed settlement for reserved tournament entries and release expired capacity once. */
import { afterAll, expect, it } from "vitest";
import { prisma } from "../../lib/prisma";
import { requiresDatabase } from "../auth/auth.test-support";
import { withPayment } from "./payment.test-support";

afterAll(() => prisma.$disconnect());

it.runIf(requiresDatabase)(
  "charges the saved entry fee and refunds a late entry without retaining capacity",
  () =>
    withPayment(async (f) => {
      const tournament = await prisma.tournament.create({
        data: {
          ownerId: f.owner.id,
          sportId: f.catalog.sport.id,
          venueId: f.catalog.venue.id,
          slug: f.catalog.venue.slug,
          name: "Payment fixture cup",
          format: "round_robin",
          status: "registration_open",
          entryFeePaise: 45_000,
          maxTeamsCount: 4,
          registeredCount: 2,
          startsOn: new Date("2099-02-01"),
          endsOn: new Date("2099-02-02"),
          rules: "Fixture",
          coverUrl: "/images/demo-court.svg",
          matchMinutes: 30,
          restMinutes: 30,
        },
      });
      const registration = (teamName: string) =>
        prisma.registration.create({
          data: {
            userId: f.owner.id,
            tournamentId: tournament.id,
            teamName,
            status: "pending_payment",
            unavailable: [],
            expiresAt: new Date(Date.now() + 60_000),
          },
        });
      const first = await registration("In time");
      const firstOrder = await f.order(first.id, undefined, "registration");
      expect(firstOrder.amountPaise).toBe(45_000);
      const success = f.proof(firstOrder);
      await f.webhook(success.rawBody, success.webhookSignature).expect(200);
      expect(
        await prisma.registration.findUnique({ where: { id: first.id } }),
      ).toMatchObject({ status: "confirmed" });

      const late = await registration("Late entry");
      const lateOrder = await f.order(late.id, undefined, "registration");
      await prisma.registration.update({
        where: { id: late.id },
        data: { expiresAt: new Date() },
      });
      const lateProof = f.proof(lateOrder);
      await f
        .webhook(lateProof.rawBody, lateProof.webhookSignature)
        .expect(200);
      await f
        .webhook(lateProof.rawBody, lateProof.webhookSignature)
        .expect(200);
      expect(
        await prisma.registration.findUnique({ where: { id: late.id } }),
      ).toMatchObject({ status: "expired" });
      expect(
        await prisma.payment.findUnique({
          where: { providerOrderId: lateOrder.orderId },
        }),
      ).toMatchObject({ status: "refunded" });
      expect(
        await prisma.tournament.findUnique({ where: { id: tournament.id } }),
      ).toMatchObject({ registeredCount: 1 });

      const closed = await registration("Closed entry");
      const closedOrder = await f.order(closed.id, undefined, "registration");
      await prisma.tournament.update({
        where: { id: tournament.id },
        data: { status: "scheduled", registeredCount: { increment: 1 } },
      });
      const closedProof = f.proof(closedOrder);
      await f
        .webhook(closedProof.rawBody, closedProof.webhookSignature)
        .expect(200);
      expect(
        await prisma.registration.findUnique({ where: { id: closed.id } }),
      ).toMatchObject({ status: "expired" });
      expect(
        await prisma.payment.findUnique({
          where: { providerOrderId: closedOrder.orderId },
        }),
      ).toMatchObject({ status: "refunded" });
    }),
);
