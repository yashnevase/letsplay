/** Assert actual SQL statement counts and capture plans only when explicitly requested. */
import { writeFile } from "node:fs/promises";
import { PrismaClient, type Prisma } from "@prisma/client";
import { expect, it, afterAll } from "vitest";
import { env } from "../../config/env";
import { prisma } from "../../lib/prisma";
import { slotRepository } from "../slots/repository";
import { catalogFixture, removeFixture } from "./catalog.test-support";
import { discoveryRepository } from "./repository";

const db = new PrismaClient({
  datasourceUrl: env.DATABASE_URL,
  log: [{ emit: "event", level: "query" }],
});
const queries: Prisma.QueryEvent[] = [];
db.$on("query", (event) => queries.push(event));
afterAll(async () => {
  await db.$disconnect();
  await prisma.$disconnect();
});

async function explain(
  label: string,
  events: Prisma.QueryEvent[],
  override?: unknown[],
) {
  if (
    process.env.SAVE_CATALOG_PLANS !== "true" ||
    env.DATABASE_PROVIDER !== "postgresql"
  )
    return;
  const blocks = [];
  for (const [index, event] of events.entries()) {
    // Query text comes from Prisma instrumentation, with bound values passed separately.
    if (!/^(?:--[^\n]*\n)*\s*SELECT\b/i.test(event.query))
      throw new Error("Expected a read query");
    const plan = await db.$queryRawUnsafe<{ "QUERY PLAN": string }[]>(
      "EXPLAIN (ANALYZE, BUFFERS) " + event.query,
      ...(override ?? JSON.parse(event.params)),
    );
    blocks.push(
      `## Statement ${index + 1}\n\n\`\`\`sql\n${event.query}\n\`\`\`\n\n\`\`\`text\n${plan.map((row) => row["QUERY PLAN"]).join("\n")}\n\`\`\``,
    );
  }
  await writeFile(
    `docs/evidence/explain-${label}.md`,
    `# EXPLAIN · ${label}\n\nLocal PostgreSQL 18.1 with demo seed and synthetic test fixtures. These plans describe the measured fixture workload.\n\n${blocks.join("\n\n")}\n`,
  );
}

it.runIf(process.env.RUN_DATABASE_TESTS === "true")(
  "reads the slot snapshot in one statement and lists venues in two",
  async () => {
    const fixture = await catalogFixture();
    try {
      queries.length = 0;
      const start = new Date("2099-02-01T00:00:00Z");
      const end = new Date("2099-02-02T00:00:00Z");
      await prisma.booking.create({
        data: {
          userId: fixture.owner.id,
          resourceId: fixture.resource.id,
          code: fixture.venue.slug + "-plan",
          kind: "player",
          status: "confirmed",
          startsAt: start,
          endsAt: new Date(start.getTime() + 1_800_000),
          amountPaise: 50000,
          slots: { create: { slotStart: start } },
        },
      });
      expect(
        await slotRepository(db)(fixture.resource.id, start, end),
      ).toMatchObject({ slotMinutes: 30 });
      expect(queries).toHaveLength(1);
      await explain(
        "slot-grid",
        [...queries],
        [start, end, fixture.resource.id],
      );

      queries.length = 0;
      const list = await discoveryRepository(db).venues(
        {
          city: fixture.city.slug,
          sport: fixture.sport.slug,
          q: "Fixture",
          sort: "rating",
        },
        5,
      );
      expect(list.map((venue) => venue.slug).sort()).toEqual(
        [fixture.venue.slug, fixture.second.slug].sort(),
      );
      expect(queries).toHaveLength(2);
      await explain("venue-search", [...queries]);
    } finally {
      await removeFixture(fixture);
    }
  },
);
