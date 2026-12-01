/** Exercise the CLI guards without pointing a destructive command at a real database. */
import { spawnSync } from "node:child_process";
import { expect, it } from "vitest";

const provider = process.env.DATABASE_PROVIDER ?? "postgresql";
const target =
  provider === "sqlite"
    ? "file://shared.invalid/database.db"
    : `${provider}://fixture@shared.invalid:1/database`;

it.each([
  {
    args: ["scripts/db.mjs", "reset"],
    mode: "production",
    message: "db:reset is only available in development or test",
  },
  {
    args: ["scripts/db.mjs", "reset"],
    mode: "test",
    message: "Reset and demo seeding require a local database",
  },
  {
    args: ["scripts/db.mjs", "setup"],
    mode: "test",
    message: "Reset and demo seeding require a local database",
  },
  {
    args: ["--import", "tsx", "apps/server/prisma/seed.ts"],
    mode: "production",
    message: "Demo seed refuses to run in production",
  },
])(
  "rejects an unsafe $mode command before accessing the database",
  ({ args, mode, message }) => {
    const run = spawnSync(process.execPath, args, {
      encoding: "utf8",
      timeout: 5000,
      env: {
        ...process.env,
        NODE_ENV: mode,
        PAYMENT_WEBHOOK_SECRET: "test-payment-secret-for-production-guard",
      APP_BASE_URL: "https://test.example",
        JWT_ACCESS_SECRET: "test-value-for-production-guard-check-long",
        DATABASE_PROVIDER: provider,
        DATABASE_URL: target,
        SEED_DEMO: "true",
      },
    });
    expect(run.error).toBeUndefined();
    expect(run.status).toBe(1);
    expect(run.stderr).toContain(message);
  },
);
