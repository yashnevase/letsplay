/** A cold home read should lease one connection, even when several rails are populated. */
import { afterAll, expect, it, vi } from "vitest";
import { prisma } from "../../lib/prisma";
import { requiresDatabase } from "../auth/auth.test-support";
import { home, invalidateHome } from "./service";

const queries = vi.hoisted(() => [] as string[]);
vi.mock("../../lib/prisma", async () => {
  const { PrismaClient } = await import("@prisma/client");
  const { env } = await import("../../config/env.js");
  const client = new PrismaClient({
    datasourceUrl: env.DATABASE_URL,
    log: [{ emit: "event", level: "query" }],
  });
  client.$on("query", ({ query }) => queries.push(query));
  return {
    prisma: client,
    unitOfWork:
      <R>(bind: (db: import("../../lib/prisma").DatabaseTransaction) => R) =>
      <T>(work: (repo: R) => Promise<T>) =>
        client.$transaction((db) => work(bind(db))),
  };
});
afterAll(() => prisma.$disconnect());

it.runIf(requiresDatabase)(
  "reads all rails on one transaction and serves cache hits without SQL",
  async () => {
    invalidateHome();
    const cold = await home();
    expect(cold).toHaveProperty("trendingVenues");
    expect(cold).toHaveProperty("tonight");
    expect(queries.filter((sql) => /^(BEGIN|COMMIT)\b/i.test(sql))).toEqual([
      expect.stringMatching(/^BEGIN\b/i),
      expect.stringMatching(/^COMMIT\b/i),
    ]);
    expect(queries.at(0)).toMatch(/^BEGIN\b/i);
    expect(queries.at(-1)).toMatch(/^COMMIT\b/i);
    queries.length = 0;
    await home();
    expect(queries).toEqual([]);
  },
);
