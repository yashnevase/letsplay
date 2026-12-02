/** Check that repair is a draft and a lost slot race preserves the entire publication. */
import { describe, expect, it } from "vitest";
import { prisma } from "../../lib/prisma";
import { requiresDatabase } from "../auth/auth.test-support";
import {
  publishPayload,
  withTournament,
  type RepairDraft,
} from "./schedule.test-support";

describe.skipIf(!requiresDatabase)("tournament reservation replacement", () => {
  it("rolls back a conflicted replacement and later retains completed, pinned and unchanged reservations", () =>
    withTournament(async (f) => {
      const draft = await f.generate();
      await f.post("publish", publishPayload(draft)).expect(200);
      const initial = await f.snapshot();
      const [completed, pinned, , , live] = initial;
      const impacted = initial.slice(2, 4);
      const impactedIds = new Set(impacted.map(({ id }) => id));
      await prisma.match.update({
        where: { id: completed!.id },
        data: { status: "completed", homeScore: 2, awayScore: 0 },
      });
      await prisma.match.update({
        where: { id: pinned!.id },
        data: { isPinned: true },
      });
      await prisma.match.update({
        where: { id: live!.id },
        data: { status: "live", homeScore: 1, awayScore: 0 },
      });
      const previous = await f.snapshot();
      const disruption = {
        resourceBlackouts: impacted.map((match) => ({
          resourceId: match.resourceId,
          window: {
            start: match.startsAt.getTime(),
            end: match.endsAt.getTime(),
          },
        })),
      };
      const repaired = (
        await f.post("repair", { seed: 5, disruption }).expect(200)
      ).body.data as RepairDraft;
      expect(await f.snapshot()).toEqual(previous);
      expect(new Set(repaired.moved.map((move) => move.matchId))).toEqual(
        impactedIds,
      );
      expect(repaired.unchanged).toBe(4);
      expect(
        repaired.violations.every((violation) => violation.severity === "soft"),
      ).toBe(true);

      const forged = repaired.schedule.map((match) =>
        match.id !== pinned!.id ? match : { ...match, isPinned: false },
      );
      await f
        .post("publish", { ...publishPayload(repaired), schedule: forged })
        .expect(409);
      const destination = repaired.schedule
        .filter((match) => impactedIds.has(match.id))
        .at(-1)!;
      const blocker = await f.hold(destination);
      const failed = await f
        .post("publish", publishPayload(repaired))
        .expect(409);
      expect(failed.body.error.code).toBe("SLOT_TAKEN");
      expect(await f.snapshot()).toEqual(previous);
      expect(
        await prisma.auditLog.count({ where: { entityId: f.tournament.id } }),
      ).toBe(1);
      expect(
        await prisma.bookingSlot.count({ where: { bookingId: blocker.id } }),
      ).toBe(2);

      await prisma.booking.update({
        where: { id: blocker.id },
        data: { holdExpiresAt: new Date(0) },
      });
      const successful = await f
        .post("publish", publishPayload(repaired))
        .expect(200);
      expect(successful.body.data.revision).not.toBe(repaired.revision);
      const after = await f.snapshot();
      expect(after.filter((match) => !impactedIds.has(match.id))).toEqual(
        previous.filter((match) => !impactedIds.has(match.id)),
      );
      for (const old of impacted) {
        const changed = after.find((match) => match.id === old.id)!;
        expect(changed.bookingId).not.toBe(old.bookingId);
        expect(changed.booking?.slots).toHaveLength(2);
        expect(changed.bookingHistory).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ id: old.bookingId, status: "cancelled" }),
            expect.objectContaining({
              id: changed.bookingId,
              status: "confirmed",
            }),
          ]),
        );
        expect(
          await prisma.bookingSlot.count({
            where: { bookingId: old.bookingId! },
          }),
        ).toBe(0);
      }
      expect(
        await prisma.bookingSlot.count({ where: { bookingId: blocker.id } }),
      ).toBe(0);
      await f.post("publish", publishPayload(repaired)).expect(409);
    }));
});
