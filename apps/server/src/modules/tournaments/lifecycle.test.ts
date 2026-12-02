/** Verify quota, capacity, expiry and result replay against the real database. */
import { describe, expect, it } from "vitest";
import { prisma } from "../../lib/prisma";
import {
  createUser,
  login,
  mutate,
  requiresDatabase,
  uniqueEmail,
} from "../auth/auth.test-support";
import {
  publishPayload,
  withTournament,
  type Draft,
} from "../schedules/schedule.test-support";
import { sweepRegistrations } from "./service";

describe.skipIf(!requiresDatabase)("tournament lifecycle", () => {
  it(
    "admits exactly one of ten entrants racing for the last place and expires it once",
    () =>
      withTournament(async (f) => {
        await prisma.tournament.update({
          where: { id: f.tournament.id },
          data: { maxTeamsCount: 5, entryFeePaise: 5000 },
        });
        const base = "/manage/tournaments/" + f.tournament.id;
        await mutate(f.client, base + "/open-registration", f.cookies).expect(
          200,
        );
        const path = "/tournaments/" + f.tournament.id + "/register";
        const responses = await Promise.all(
          Array.from({ length: 10 }, (_, i) =>
            mutate(f.client, path, f.cookies, {
              teamName: "Entrant " + i,
              unavailable: [],
            }),
          ),
        );
        const winner = responses.filter((res) => res.status === 201);
        expect(winner).toHaveLength(1);
        expect(
          responses.filter(
            (res) =>
              res.status === 409 && res.body.error.code === "CAPACITY_FULL",
          ),
        ).toHaveLength(9);
        const entry = winner[0]!.body.data;
        expect(entry.status).toBe("pending_payment");
        const checkout = await mutate(f.client, "/payments/order", f.cookies, {
          purpose: "registration",
          refId: entry.id,
        })
          .set("Idempotency-Key", entry.id)
          .expect(200);
        expect(checkout.body.data.amountPaise).toBe(5000);
        await prisma.registration.update({
          where: { id: entry.id },
          data: { expiresAt: new Date(0) },
        });
        await Promise.all([sweepRegistrations(), sweepRegistrations()]);
        expect(
          await prisma.registration.findUnique({ where: { id: entry.id } }),
        ).toMatchObject({ status: "expired" });
        expect(
          await prisma.tournament.findUnique({
            where: { id: f.tournament.id },
          }),
        ).toMatchObject({ registeredCount: 4 });
        await mutate(f.client, path, f.cookies, {
          teamName: entry.teamName,
        }).expect(201);
      }),
    40_000,
  );

  it(
    "serializes organizer creation quota and hides another organizer's tournament",
    () =>
      withTournament(async (f) => {
        const outsider = await createUser(uniqueEmail(), "organizer");
        try {
          const { cookies } = await login(f.client, outsider.email);
          const target =
            "/manage/tournaments/" + f.tournament.id + "/open-registration";
          await mutate(f.client, target, cookies).expect(404);
          await mutate(f.client, target, {}).expect(401);
          await mutate(f.client, target, f.cookies, {
            unexpected: true,
          }).expect(400);
          await prisma.organizerLimit.create({
            data: {
              userId: f.owner.id,
              maxActiveTournamentsCount: 2,
              maxTeamsPerTournamentCount: 4,
              maxVenuesCount: 1,
            },
          });
          const input = {
            name: "Quota cup",
            sportId: f.tournament.sportId,
            venueId: f.tournament.venueId,
            format: "round_robin",
            entryFeePaise: 0,
            maxTeamsCount: 4,
            startsOn: "2099-02-01",
            endsOn: "2099-02-04",
            matchMinutes: 60,
            restMinutes: 30,
            rules: "Rules",
          };
          const create = (body: object) =>
            mutate(f.client, "/manage/tournaments", f.cookies, body);
          const oversized = await create({ ...input, maxTeamsCount: 5 }).expect(
            409,
          );
          expect(oversized.body.error.code).toBe("LIMIT_REACHED");
          const both = await Promise.all([create(input), create(input)]);
          expect(both.map((res) => res.status).sort()).toEqual([201, 409]);
          expect(both.find((res) => res.status === 409)?.body.error.code).toBe(
            "LIMIT_REACHED",
          );
          const created = both.find((res) => res.status === 201)?.body.data.id;
          if (!created) throw new Error("Expected one created tournament");
          await prisma.auditLog.deleteMany({ where: { entityId: created } });
          await prisma.tournament.delete({ where: { id: created } });
        } finally {
          await prisma.organizerLimit.deleteMany({
            where: { userId: f.owner.id },
          });
          await prisma.refreshToken.deleteMany({
            where: { userId: outsider.id },
          });
          await prisma.user.delete({ where: { id: outsider.id } });
        }
      }),
    25_000,
  );

  it(
    "advances knockout winners and awards completion exactly once on result replay",
    () =>
      withTournament(async (f) => {
        const draft = await f.generate();
        const published = (
          await f.post("publish", publishPayload(draft)).expect(200)
        ).body.data as Draft;
        const semifinals = published.schedule.filter(
          (match) => match.round === 1,
        );
        const final = published.schedule.find((match) => match.round === 2)!;
        const score = (id: string, homeScore = 2) =>
          mutate(f.client, "/manage/matches/" + id + "/result", f.cookies, {
            homeScore,
            awayScore: 1,
          });
        await score(final.id).expect(409);
        for (const semi of semifinals) await score(semi.id).expect(200);
        const responses = await Promise.all([score(final.id), score(final.id)]);
        expect(responses.map((res) => res.status)).toEqual([200, 200]);
        expect(responses[0]?.body.data.tournamentStatus).toBe("completed");
        await score(final.id, 3).expect(409);
        expect(
          await prisma.achievement.findMany({
            where: { tournamentId: f.tournament.id },
          }),
        ).toMatchObject([{ userId: f.owner.id, kind: "tournament_winner" }]);
      }, "knockout"),
    25_000,
  );
});
