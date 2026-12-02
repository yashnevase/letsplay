/** Verify the validator gate, scope, and bracket persistence against either real database. */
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
} from "./schedule.test-support";

describe.skipIf(!requiresDatabase)("tournament schedule publication", () => {
  it("rejects a round robin that would exceed the publication limit", () =>
    withTournament(async (f) => {
      await prisma.registration.createMany({
        data: Array.from({ length: 61 }, (_, index) => ({
          tournamentId: f.tournament.id,
          userId: f.owner.id,
          teamName: "Expanded team " + index,
          status: "confirmed",
          unavailable: [],
        })),
      });
      const response = await f.post("generate", {}).expect(409);
      expect(response.body.error).toMatchObject({
        code: "SCHEDULE_INFEASIBLE",
        details: {
          infeasible: [expect.objectContaining({ code: "SEARCH_LIMIT" })],
        },
      });
      expect(await f.snapshot()).toEqual([]);
    }));

  it("rejects overlapping fixtures and publishes hard-valid drafts with soft warnings", () =>
    withTournament(async (f) => {
      const draft = await f.generate();
      expect(await f.snapshot()).toEqual([]);
      const [first, second] = draft.schedule;
      const overlapping = draft.schedule.map((match) =>
        match.id !== second!.id
          ? match
          : {
              ...match,
              resourceId: first!.resourceId,
              start: first!.start,
              end: first!.end,
            },
      );
      const invalid = await f
        .post("publish", { ...publishPayload(draft), schedule: overlapping })
        .expect(409);
      expect(invalid.body.error.code).toBe("SCHEDULE_INVALID");
      expect(invalid.body.error.details.violations).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            severity: "hard",
            code: "RESOURCE_OVERLAP",
          }),
        ]),
      );
      expect(await f.snapshot()).toEqual([]);

      // Deliberately give every pairing against this team the same home orientation.
      const team = first!.homeTeamId;
      const schedule = draft.schedule.map((match) =>
        match.awayTeamId === team
          ? { ...match, homeTeamId: team, awayTeamId: match.homeTeamId }
          : match,
      );
      const requests = await Promise.all([
        f.post("publish", { ...publishPayload(draft), schedule }),
        f.post("publish", { ...publishPayload(draft), schedule }),
      ]);
      expect(requests.map(({ status }) => status).sort()).toEqual([200, 409]);
      const response = requests.find(({ status }) => status === 200)!;
      const conflicted = requests.find(({ status }) => status === 409)!;
      expect(conflicted.body.error.code).toBe("CONFLICT");
      expect(response.body.data.warnings).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            severity: "soft",
            code: "HOME_AWAY_BALANCE",
          }),
        ]),
      );
      const published = await f.snapshot();
      expect(published).toHaveLength(6);
      for (const match of published) {
        expect(match.booking).toMatchObject({
          kind: "tournament_match",
          amountPaise: 0,
          status: "confirmed",
        });
        expect(
          match.booking?.slots.map((slot) => slot.slotStart.getTime()),
        ).toEqual([
          match.startsAt.getTime(),
          match.startsAt.getTime() + 1_800_000,
        ]);
      }
    }));

  it("persists unresolved knockout teams with both sources reserved", () =>
    withTournament(async (f) => {
      const draft = await f.generate();
      const response = await f
        .post("publish", publishPayload(draft))
        .expect(200);
      const matches = (response.body.data as Draft).schedule;
      expect(matches).toHaveLength(3);
      const rows = await f.snapshot();
      const final = rows.find((match) => match.round === 2);
      expect(final).toMatchObject({
        homeRegistrationId: null,
        awayRegistrationId: null,
      });
      expect(
        [final?.homeSourceMatchId, final?.awaySourceMatchId].sort(),
      ).toEqual(
        rows
          .filter((match) => match.round === 1)
          .map((match) => match.id)
          .sort(),
      );
      expect(rows.every((match) => match.booking?.slots.length === 2)).toBe(
        true,
      );
    }, "knockout"));

  it("keeps the draft unpublished while a registration can still settle", () =>
    withTournament(async (f) => {
      const draft = await f.generate();
      const pending = await prisma.registration.create({
        data: {
          tournamentId: f.tournament.id,
          userId: f.owner.id,
          teamName: "Awaiting payment",
          status: "pending_payment",
          expiresAt: new Date("2099-01-31T00:00:00Z"),
          unavailable: [],
        },
      });
      const blocked = await f
        .post("publish", publishPayload(draft))
        .expect(409);
      expect(blocked.body.error.code).toBe("INVALID_STATE");
      expect(await f.snapshot()).toEqual([]);
      await prisma.registration.update({
        where: { id: pending.id },
        data: { expiresAt: new Date(0) },
      });
      await f.post("publish", publishPayload(draft)).expect(200);
    }));

  it("requires a session, permission, ownership, CSRF and valid bodies for every schedule write", () =>
    withTournament(async (f) => {
      const player = await createUser(uniqueEmail());
      const outsider = await createUser(uniqueEmail(), "organizer");
      try {
        const member = await login(f.client, player.email);
        const other = await login(f.client, outsider.email);
        const draft = await f.generate();
        const valid = {
          generate: {},
          publish: publishPayload(draft),
          repair: { disruption: {} },
        };
        for (const operation of ["generate", "repair", "publish"] as const) {
          const path = f.path + operation;
          await mutate(f.client, path, {}, valid[operation]).expect(401);
          await mutate(f.client, path, member.cookies, valid[operation]).expect(
            403,
          );
          await mutate(f.client, path, f.cookies, valid[operation])
            .set("X-CSRF-Token", "")
            .expect(403);
          await mutate(f.client, path, other.cookies, valid[operation]).expect(
            404,
          );
          await mutate(f.client, path, f.cookies, { unexpected: true }).expect(
            400,
          );
        }
        expect(await f.snapshot()).toEqual([]);
      } finally {
        const ids = [player.id, outsider.id];
        await prisma.refreshToken.deleteMany({
          where: { userId: { in: ids } },
        });
        await prisma.user.deleteMany({ where: { id: { in: ids } } });
      }
    }));
});
