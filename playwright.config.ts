/** Exercise the production SPA through the same server used for deployment. */
import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { defineConfig, devices } from "@playwright/test";

if (existsSync(".env")) loadEnvFile(".env");

export default defineConfig({
  testDir: "./tests/e2e",
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    ...devices["Desktop Chrome"],
    baseURL: "http://127.0.0.1:43173",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  webServer: {
    command: "npm start",
    url: "http://127.0.0.1:43173/",
    env: {
      NODE_ENV: "test",
      PORT: "43173",
      HOST: "127.0.0.1",
      APP_BASE_URL: "http://127.0.0.1:43173",
      DATABASE_URL:
        process.env.DATABASE_URL ??
        "postgresql://postgres:postgres@localhost:5432/letsplay",
    },
  },
});
