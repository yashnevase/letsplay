/** Keep HTTP integration tests separate from Playwright browser scenarios. */
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // SQLite serializes writes. Limit file workers while preserving in-test races.
    maxWorkers: process.env.DATABASE_PROVIDER === "sqlite" ? 2 : undefined,
    include: [
      "apps/server/src/**/*.test.ts",
      "apps/server/prisma/**/*.test.ts",
      "packages/scheduler/src/**/*.test.ts",
      "scripts/**/*.test.ts",
    ],
    setupFiles: ["tests/test-env.ts"],
  },
});
