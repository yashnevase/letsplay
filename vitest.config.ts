/** Keep HTTP integration tests separate from Playwright browser scenarios. */
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: [
      "apps/server/src/**/*.test.ts",
      "apps/server/prisma/**/*.test.ts",
      "packages/scheduler/src/**/*.test.ts",
    ],
    setupFiles: ["tests/test-env.ts"],
  },
});
