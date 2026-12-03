/** Race a walk-in block against a player hold on the same canonical slot. */
import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { prisma } from "../../lib/prisma";
import {
  createUser,
  login,
  mutate,
  requiresDatabase,
  uniqueEmail,
} from "../auth/auth.test-support";
import { withTournament } from "../schedules/schedule.test-support";

it.runIf(requiresDatabase)(
  "allows exactly one owner block or player hold on the same slot",
  () =>
    withTournament(async (f) => {
      const player = await createUser(uniqueEmail());
      const other = await createUser(uniqueEmail(), "organizer");
      try {
        const { cookies } = await login(f.client, player.email);
        const outsider = await login(f.client, other.email);
        const interval = {
          startsAt: "2099-02-01T00:30:00.000Z",
          endsAt: "2099-02-01T01:30:00.000Z",
        };
        const path = "/manage/resources/" + f.court.id + "/blocks";
        await mutate(f.client, path, {}, interval).expect(401);
        await mutate(f.client, path, cookies, interval).expect(403);
        await mutate(f.client, path, outsider.cookies, interval).expect(404);
        await mutate(f.client, path, f.cookies, { startsAt: "bad" }).expect(
          400,
        );
        const [block, hold] = await Promise.all([
          mutate(f.client, path, f.cookies, interval),
          mutate(f.client, "/bookings/hold", cookies, {
            ...interval,
            resourceId: f.court.id,
          }).set("Idempotency-Key", randomUUID()),
        ]);
        expect([block.status, hold.status].sort()).toEqual([201, 409]);
        expect((block.status === 409 ? block : hold).body.error.code).toBe(
          "SLOT_TAKEN",
        );
        const bookings = await prisma.booking.findMany({
          where: { resourceId: f.court.id },
          include: { slots: true },
        });
        expect(bookings).toHaveLength(1);
        expect(bookings[0]).toMatchObject(
          block.status === 201
            ? {
                kind: "blocked_by_host",
                status: "confirmed",
                amountPaise: 0,
                holdExpiresAt: null,
              }
            : { kind: "player", status: "held" },
        );
        expect(bookings[0]?.slots).toHaveLength(2);
        const key = randomUUID();
        const adjacent = {
          startsAt: interval.endsAt,
          endsAt: "2099-02-01T02:00:00.000Z",
        };
        const reserve = () =>
          mutate(f.client, path, f.cookies, adjacent).set(
            "Idempotency-Key",
            key,
          );
        const booked = (await reserve().expect(201)).body.data;
        expect((await reserve().expect(200)).body.data.id).toBe(booked.id);
        expect(
          await prisma.auditLog.count({
            where: {
              actorId: f.owner.id,
              entityId: booked.id,
              action: "booking:host-block",
            },
          }),
        ).toBe(1);
        const releasePath = "/manage/bookings/" + booked.id;
        const release = (session: Record<string, string>) =>
          mutate(f.client, releasePath, session, {}, "delete");
        await release({}).expect(401);
        await release(cookies).expect(403);
        await release(outsider.cookies).expect(404);
        await release({ ...f.cookies, lp_csrf: "invalid" }).expect(403);
        for (let attempt = 0; attempt < 2; attempt++) {
          const response = await release(f.cookies).expect(200);
          expect(response.body.data.status).toBe("cancelled");
        }
        expect(
          await prisma.bookingSlot.count({ where: { bookingId: booked.id } }),
        ).toBe(0);
        expect(
          await prisma.auditLog.count({
            where: {
              actorId: f.owner.id,
              entityId: booked.id,
              action: "booking:host-release",
            },
          }),
        ).toBe(1);
        await mutate(f.client, "/bookings/hold", cookies, {
          ...adjacent,
          resourceId: f.court.id,
        })
          .set("Idempotency-Key", randomUUID())
          .expect(201);
      } finally {
        await prisma.bookingSlot.deleteMany({
          where: { booking: { userId: player.id } },
        });
        await prisma.booking.deleteMany({ where: { userId: player.id } });
        await prisma.refreshToken.deleteMany({
          where: { userId: { in: [player.id, other.id] } },
        });
        await prisma.user.deleteMany({
          where: { id: { in: [player.id, other.id] } },
        });
      }
    }),
  25_000,
);
