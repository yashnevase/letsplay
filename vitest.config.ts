/** Keep HTTP integration tests separate from Playwright browser scenarios. */
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // SQLite has one writer. Run fixture files serially while preserving in-test races.
    maxWorkers: process.env.DATABASE_PROVIDER === "sqlite" ? 1 : undefined,
    include: [
      "apps/server/src/**/*.test.ts",
      "apps/server/prisma/**/*.test.ts",
      "packages/scheduler/src/**/*.test.ts",
      "scripts/**/*.test.ts",
    ],
    setupFiles: ["tests/test-env.ts"],
  },
});
