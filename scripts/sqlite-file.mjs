/** Some Windows Prisma builds require a SQLite file before migrate deploy. */
import { closeSync, openSync } from "node:fs";
import { dirname, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { schemaPath } from "./db-config.mjs";

export function prepareSqliteFile(databaseUrl) {
  const base = pathToFileURL(dirname(schemaPath) + sep);
  const url = new URL(databaseUrl, base);
  if (
    url.hostname ||
    url.searchParams.get("mode") === "memory" ||
    databaseUrl.startsWith("file::memory:")
  ) {
    throw new Error("SQLite migrations require a persistent local file.");
  }

  try {
    closeSync(openSync(fileURLToPath(url), "wx"));
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
  }
}
