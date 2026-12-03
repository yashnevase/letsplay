/** Confirm Prisma receives the configured connection budget on SQL servers. */
import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

it.each([
  ["postgresql", "postgresql://test@localhost/test?pgbouncer=true", "7"],
  ["postgresql", "postgresql://test@localhost/test?connection_limit=3", "3"],
  ["mysql", "mysql://test@localhost/test", "7"],
  ["sqlite", "file:./fixture.db", null],
] as const)(
  "resolves the pool setting for %s",
  async (provider, url, limit) => {
    vi.stubEnv("DATABASE_PROVIDER", provider);
    vi.stubEnv("DATABASE_URL", url);
    vi.stubEnv("DB_POOL_MAX", "7");
    const { env } = await import("./env.js");

    const resolved = new URL(env.DATABASE_URL);
    expect(resolved.searchParams.get("connection_limit")).toBe(limit);
    expect(resolved.searchParams.get("pgbouncer")).toBe(
      new URL(url).searchParams.get("pgbouncer"),
    );
    if (provider === "sqlite") expect(env.DATABASE_URL).toBe(url);
  },
);

it("rejects a nonpositive database pool size at startup", async () => {
  vi.stubEnv("DB_POOL_MAX", "0");
  await expect(import("./env.js")).rejects.toThrow("DB_POOL_MAX");
});
