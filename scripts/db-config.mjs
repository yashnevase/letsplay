/** Keep Prisma's CLI and runtime pointed at the same active schema. */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnvFile } from "node:process";

export const root = fileURLToPath(new URL("../", import.meta.url));
export const schemaPath = resolve(root, "apps/server/prisma/schema.prisma");
export const migrationsPath = resolve(dirname(schemaPath), "migrations");

try {
  loadEnvFile(resolve(root, ".env"));
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}

const providerPattern =
  /(^datasource db\s*\{\s*provider\s*=\s*")(postgresql|sqlite|mysql)(")/m;
export const databaseUrls = {
  postgresql: "postgresql://postgres:postgres@localhost:5432/letsplay",
  sqlite: "file:./dev.db",
  mysql: "mysql://root:password@localhost:3306/letsplay",
};

export function readSchema() {
  return readFileSync(schemaPath, "utf8");
}

export function schemaProvider(source) {
  const provider = providerPattern.exec(source)?.[2];
  if (!provider)
    throw new Error("Could not identify the Prisma datasource provider.");
  return provider;
}

export function renderSchema(source, provider) {
  if (!Object.hasOwn(databaseUrls, provider))
    throw new Error("Choose postgresql, sqlite, or mysql.");
  schemaProvider(source);
  return source.replace(
    providerPattern,
    (_match, before, _old, after) => before + provider + after,
  );
}

export function requireDevelopment(action) {
  if (![undefined, "test", "development"].includes(process.env.NODE_ENV)) {
    throw new Error(`${action} is only available in development or test.`);
  }
}

export function databaseEnvironment() {
  const provider = schemaProvider(readSchema());
  if (
    process.env.DATABASE_PROVIDER &&
    process.env.DATABASE_PROVIDER !== provider
  ) {
    throw new Error(
      `DATABASE_PROVIDER does not match the active Prisma schema (${provider}). Run db:switch first.`,
    );
  }
  const url = process.env.DATABASE_URL;
  const scheme =
    provider === "postgresql"
      ? /^postgres(?:ql)?:\/\//
      : provider === "sqlite"
        ? /^file:/
        : /^mysql:\/\//;
  if (!url || !scheme.test(url))
    throw new Error(
      `Set DATABASE_URL for ${provider} before running this command.`,
    );
  return { ...process.env, DATABASE_PROVIDER: provider };
}
