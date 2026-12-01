/** Generate a provider-matched client without changing the committed PostgreSQL schema. */
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { loadEnvFile } from "node:process";

try {
  loadEnvFile();
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
const provider = process.env.DATABASE_PROVIDER ?? "postgresql";
if (!["postgresql", "sqlite", "mysql"].includes(provider))
  throw new Error("Invalid DATABASE_PROVIDER");
const location = "apps/server/prisma/schema.prisma";
const temporary =
  provider === "postgresql"
    ? undefined
    : mkdtempSync(resolve("apps/server/prisma/.generated-"));

try {
  const schema = temporary ? join(temporary, "schema.prisma") : location;
  if (temporary) {
    const source = readFileSync(location, "utf8").replace(
      'provider = "postgresql"',
      `provider = "${provider}"`,
    );
    writeFileSync(schema, source);
  }
  const result = spawnSync(
    process.execPath,
    [
      resolve("node_modules/prisma/build/index.js"),
      "generate",
      "--schema",
      schema,
      "--allow-no-models",
    ],
    { stdio: "inherit" },
  );
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  if (temporary) rmSync(temporary, { recursive: true, force: true });
}
