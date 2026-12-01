/** Parse the process environment once before accepting traffic. */
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { loadEnvFile } from "node:process";
import { z } from "zod";

const rootEnv = resolve(__dirname, "../../../../.env");
if (existsSync(rootEnv)) loadEnvFile(rootEnv);

const schema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  HOST: z.string().min(1).default("0.0.0.0"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_PROVIDER: z
    .enum(["postgresql", "mysql", "sqlite"])
    .default("postgresql"),
  DATABASE_URL: z.string().min(1),
  APP_BASE_URL: z.string().url().default("http://localhost:3000"),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  throw new Error(
    `Invalid configuration: ${parsed.error.issues.map((issue) => issue.path.join(".")).join(", ")}`,
  );
}

const schemes = {
  postgresql: /^postgres(?:ql)?:\/\//,
  mysql: /^mysql:\/\//,
  sqlite: /^file:/,
};
if (!schemes[parsed.data.DATABASE_PROVIDER].test(parsed.data.DATABASE_URL)) {
  throw new Error("DATABASE_URL does not match DATABASE_PROVIDER");
}

export const env = parsed.data;
