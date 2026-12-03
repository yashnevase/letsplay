/** Force publication to begin while venue suspension holds the moderation lock. */
import { setTimeout as wait } from "node:timers/promises";
import { expect, it } from "vitest";
import { env } from "../../config/env";
import { prisma } from "../../lib/prisma";
import { mutate, requiresDatabase } from "../auth/auth.test-support";
import { publishPayload, withTournament } from "./schedule.test-support";

it.runIf(requiresDatabase && env.DATABASE_PROVIDER === "postgresql")(
  "rejects publication when a concurrent venue suspension wins the row lock",
  () =>
    withTournament(async (f) => {
      const draft = await f.generate();
      let locked!: () => void;
      let commit!: () => void;
      const entered = new Promise<void>((resolve) => {
        locked = resolve;
      });
      const canCommit = new Promise<void>((resolve) => {
        commit = resolve;
      });
      const suspension = prisma.$transaction(async (db) => {
        await db.venue.update({
          where: { id: f.court.venueId },
          data: { status: "suspended" },
        });
        locked();
        await canCommit;
      });

      await Promise.race([entered, suspension]);
      const publish = mutate(
        f.client,
        f.path + "publish",
        f.cookies,
        publishPayload(draft),
      ).then((response) => response);
      try {
        await Promise.race([publish, wait(1500)]);
      } finally {
        commit();
        await suspension;
      }
      expect((await publish).status).toBe(409);
      expect(await f.snapshot()).toEqual([]);
    }),
  15_000,
);
