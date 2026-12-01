/** Exercise database-backed holds, expiry and ownership transitions with controlled clocks. */
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { env } from "../../config/env";
import { MINUTE_MS } from "../../constants/discovery";
import { prisma } from "../../lib/prisma";
import {
  catalogFixture,
  removeFixture,
} from "../discovery/catalog.test-support";
import { bookingService, createBookingService } from "./service";

const first = Date.parse("2099-02-01T00:30:00.000Z");
const unit = 30 * MINUTE_MS;
type Fixture = Awaited<ReturnType<typeof catalogFixture>>;
const interval = (f: Fixture, from: number, until: number) => ({
  resourceId: f.resource.id,
  startsAt: new Date(first + unit * from),
  endsAt: new Date(first + unit * until),
});

async function withFixture(work: (fixture: Fixture) => Promise<void>) {
  const fixture = await catalogFixture();
  try {
    await work(fixture);
  } finally {
    await removeFixture(fixture);
  }
}

afterAll(() => prisma.$disconnect());

describe.runIf(process.env.RUN_DATABASE_TESTS === "true")(
  "booking lifecycle",
  () => {
    it("allows adjacent locks, rolls back a partially overlapping span, and replays the original booking", () =>
      withFixture(async (f) => {
        const key = randomUUID();
        const owner = f.owner.id;
        const clock = () => new Date(first - 24 * 60 * MINUTE_MS);
        const service = createBookingService(clock);
        const attempts = await Promise.all([
          service.hold(owner, interval(f, 1, 2), key),
          service.hold(owner, interval(f, 1, 2), key),
        ]);
        const original = attempts.find((result) => result.created);
        if (!original) throw new Error("The idempotency race had no winner");
        const replay = attempts.find((result) => !result.created);
        expect(original.booking.amountPaise).toBe(75000);
        expect(replay).toEqual({ booking: original.booking, created: false });
        await expect(
          service.hold(owner, interval(f, 0, 1), key),
        ).rejects.toMatchObject({ code: "CONFLICT" });

        await expect(
          service.hold(owner, interval(f, 0, 2), randomUUID()),
        ).rejects.toMatchObject({ code: "SLOT_TAKEN", status: 409 });
        expect(
          await prisma.booking.count({ where: { resourceId: f.resource.id } }),
        ).toBe(1);
        expect(
          await prisma.bookingSlot.count({
            where: { resourceId: f.resource.id },
          }),
        ).toBe(1);
        const next = await service.hold(owner, interval(f, 0, 1), randomUUID());
        expect(next.booking.status).toBe("held");
        expect(
          await prisma.bookingSlot.count({
            where: { resourceId: f.resource.id },
          }),
        ).toBe(2);

        await expect(
          service.hold(
            owner,
            {
              ...interval(f, 2, 3),
              startsAt: new Date(first + 2 * unit + 1),
              endsAt: new Date(first + 3 * unit + 1),
            },
            randomUUID(),
          ),
        ).rejects.toMatchObject({ code: "VALIDATION" });
        await expect(
          service.hold(owner, interval(f, 4, 5), randomUUID()),
        ).rejects.toMatchObject({ code: "VALIDATION" });
      }));

    it("allows the next buyer to re-book at the deadline and refuses late confirmation", () =>
      withFixture(async (f) => {
        const owner = f.owner.id;
        const clock = new Date(first - 24 * 60 * MINUTE_MS);
        const initial = createBookingService(() => clock);
        const held = await initial.hold(owner, interval(f, 0, 1), randomUUID());
        const deadline = held.booking.holdExpiresAt;
        expect(deadline?.getTime()).toBe(
          clock.getTime() + env.HOLD_MINUTES * MINUTE_MS,
        );
        if (!deadline) throw new Error("Missing expiry");
        const atExpiry = createBookingService(() => deadline);
        await expect(atExpiry.confirm(held.booking.id)).rejects.toMatchObject({
          code: "HOLD_EXPIRED",
        });
        const replacement = await atExpiry.hold(
          owner,
          interval(f, 0, 1),
          randomUUID(),
        );
        expect(replacement.booking.id).not.toBe(held.booking.id);
        expect(
          await prisma.booking.findUnique({ where: { id: held.booking.id } }),
        ).toMatchObject({ status: "expired" });
        expect(
          await prisma.bookingSlot.findMany({
            where: { resourceId: f.resource.id },
          }),
        ).toMatchObject([{ bookingId: replacement.booking.id }]);
      }));

    it("confirms idempotently and applies the inclusive cancellation cutoff without leaking ownership", () =>
      withFixture(async (f) => {
        const owner = f.owner.id;
        const deadline = first - env.CANCEL_CUTOFF_HOURS * 60 * MINUTE_MS;
        const initial = createBookingService(
          () => new Date(deadline - 60 * MINUTE_MS),
        );
        const held = await initial.hold(owner, interval(f, 0, 1), randomUUID());
        const id = held.booking.id;
        const confirmed = await initial.confirm(id);
        expect(confirmed.status).toBe("confirmed");
        expect(await initial.confirm(id)).toEqual(confirmed);
        const late = createBookingService(() => new Date(deadline + 1));
        await expect(late.cancel(id, owner)).rejects.toMatchObject({
          code: "INVALID_STATE",
        });
        const exact = createBookingService(() => new Date(deadline));
        await expect(exact.cancel(id, f.resource.id)).rejects.toMatchObject({
          code: "NOT_FOUND",
        });
        if (env.CANCEL_CUTOFF_HOURS === 0) {
          // A started slot cannot be cancelled even when the configured cutoff is zero.
          await expect(exact.cancel(id, owner)).rejects.toMatchObject({
            code: "INVALID_STATE",
          });
        }
        const eligible =
          env.CANCEL_CUTOFF_HOURS === 0
            ? createBookingService(() => new Date(deadline - 1))
            : exact;
        const cancelled = await eligible.cancel(id, owner);
        expect(cancelled.status).toBe("cancelled");
        expect(await eligible.cancel(id, owner)).toEqual(cancelled);
        expect(
          await prisma.bookingSlot.count({ where: { bookingId: id } }),
        ).toBe(0);
        expect(
          (await initial.hold(owner, interval(f, 0, 1), randomUUID())).created,
        ).toBe(true);
      }));

    it("is safe when two sweepers find the same stale hold", () =>
      withFixture(async (f) => {
        const owner = f.owner.id;
        const { booking: stale } = await bookingService.hold(
          owner,
          interval(f, 0, 1),
          randomUUID(),
        );
        const { booking: live } = await bookingService.hold(
          owner,
          interval(f, 1, 2),
          randomUUID(),
        );
        await prisma.booking.update({
          where: { id: stale.id },
          data: { holdExpiresAt: new Date(0) },
        });
        await Promise.all([
          bookingService.sweep(),
          createBookingService().sweep(),
        ]);
        expect(
          await prisma.booking.findUnique({ where: { id: stale.id } }),
        ).toMatchObject({ status: "expired" });
        expect(
          await prisma.bookingSlot.findMany({
            where: { resourceId: f.resource.id },
          }),
        ).toMatchObject([{ bookingId: live.id }]);
      }));
  },
);
