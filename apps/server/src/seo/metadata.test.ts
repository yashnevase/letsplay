/** Assert database reads for head metadata without loading the SPA detail payload. */
import { afterAll, expect, it, vi } from "vitest";
import { prisma } from "../lib/prisma";
import { requiresDatabase } from "../modules/auth/auth.test-support";
import { withTournament } from "../modules/schedules/schedule.test-support";
import { metadata } from "./metadata";

const queries = vi.hoisted(() => [] as string[]);
vi.mock("../lib/prisma", async (importOriginal) => {
  const original = await importOriginal<typeof import("../lib/prisma")>();
  const { PrismaClient } = await import("@prisma/client");
  const { env } = await import("../config/env.js");
  const db = new PrismaClient({
    datasourceUrl: env.DATABASE_URL,
    log: [{ emit: "event", level: "query" }],
  });
  db.$on("query", (event) => queries.push(event.query));
  return { ...original, prisma: db };
});
afterAll(() => prisma.$disconnect());

it.runIf(requiresDatabase)(
  "loads tournament metadata without teams or fixtures and hides private tournaments",
  () =>
    withTournament(async (f) => {
      const path = "/tournaments/" + f.tournament.slug;
      await prisma.tournament.update({
        where: { id: f.tournament.id },
        data: { status: "scheduled" },
      });
      await prisma.match.create({
        data: {
          tournamentId: f.tournament.id,
          resourceId: f.court.id,
          round: 1,
          startsAt: f.tournament.startsOn,
          endsAt: f.tournament.endsOn,
          status: "scheduled",
        },
      });

      queries.length = 0;
      expect(await metadata(path)).toMatchObject({
        path,
        title: "Fixture tournament | LetsPlay",
      });
      expect(queries).toHaveLength(1);
      expect(queries[0]).not.toMatch(/"(?:registrations|matches)"/);

      await prisma.tournament.update({
        where: { id: f.tournament.id },
        data: { isPrivate: true },
      });
      expect(await metadata(path)).toMatchObject({
        noindex: true,
        missing: true,
      });
    }),
);
