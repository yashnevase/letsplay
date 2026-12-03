/** Parse the process environment once before accepting traffic. */
import {
  DEFAULT_CANCEL_CUTOFF_HOURS,
  DEFAULT_HOLD_MINUTES,
} from "../constants/booking";
import { isIP } from "node:net";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { loadEnvFile } from "node:process";
import { z } from "zod";

const rootEnv = resolve(__dirname, "../../../../.env");
if (existsSync(rootEnv)) loadEnvFile(rootEnv);

const exactOrigin = z
  .url({ protocol: /^https?$/ })
  .pipe(
    z
      .string()
      .refine(
        (value) => new URL(value).origin === value,
        "Expected an exact origin",
      ),
  );
const originList = z
  .string()
  .default("")
  .transform((value) =>
    value
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
  )
  .pipe(z.array(exactOrigin));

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
  DB_POOL_MAX: z.coerce.number().int().positive().default(10),
  APP_BASE_URL: z.string().url().default("http://localhost:3000"),
  CORS_ORIGINS: originList,
  TRUST_PROXY: z
    .string()
    .default("")
    .transform((value) =>
      value
        .split(",")
        .map((ip) => ip.trim())
        .filter(Boolean),
    )
    .refine(
      (addresses) => addresses.every((ip) => isIP(ip) !== 0),
      "Expected exact proxy IP addresses",
    ),
  IMAGE_ORIGINS: originList.refine((origins) =>
    origins.every((origin) => origin.startsWith("https://")),
  ),
  JWT_ACCESS_SECRET: z
    .string()
    .min(32)
    .default("development-only-dev-secret-change-me"),
  JWT_ACCESS_TTL_MINUTES: z.coerce.number().int().min(1).max(15).default(15),
  REFRESH_TTL_DAYS: z.coerce.number().int().min(1).max(30).default(30),
  HOLD_MINUTES: z.coerce
    .number()
    .int()
    .min(1)
    .max(60)
    .default(DEFAULT_HOLD_MINUTES),
  CANCEL_CUTOFF_HOURS: z.coerce
    .number()
    .int()
    .min(0)
    .max(168)
    .default(DEFAULT_CANCEL_CUTOFF_HOURS),
  COOKIE_SECURE: z.enum(["true", "false"]).optional(),
  PAYMENT_PROVIDER: z
    .enum(["mock", "razorpay_test", "razorpay_live"])
    .default("mock"),
  PAYMENT_WEBHOOK_SECRET: z
    .string()
    .min(1)
    .default("development-only-payment-secret-change-me"),
  SMTP_HOST: z.string().min(1).default("localhost"),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(1025),
  SMTP_USER: z.string().default(""),
  SMTP_PASS: z.string().default(""),
  SMTP_FROM: z.string().min(1).default("LetsPlay <no-reply@letsplay.test>"),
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

const config = parsed.data;
const production = config.NODE_ENV === "production";
if (
  production &&
  (config.JWT_ACCESS_SECRET.includes("change-me") ||
    new URL(config.APP_BASE_URL).protocol !== "https:")
)
  throw new Error(
    "Production requires a private JWT_ACCESS_SECRET and HTTPS APP_BASE_URL",
  );

if (
  production &&
  config.PAYMENT_PROVIDER === "mock" &&
  (config.PAYMENT_WEBHOOK_SECRET.length < 32 ||
    config.PAYMENT_WEBHOOK_SECRET.includes("change-me"))
)
  throw new Error(
    "Production mock payments require a private PAYMENT_WEBHOOK_SECRET of at least 32 characters",
  );

function databaseUrl() {
  if (config.DATABASE_PROVIDER === "sqlite") return config.DATABASE_URL;
  const url = new URL(config.DATABASE_URL);
  if (!url.searchParams.has("connection_limit"))
    url.searchParams.set("connection_limit", String(config.DB_POOL_MAX));
  return url.toString();
}

export const env = {
  ...config,
  DATABASE_URL: databaseUrl(),
  COOKIE_SECURE: production || config.COOKIE_SECURE === "true",
};
export const trustedOrigins = new Set([
  new URL(env.APP_BASE_URL).origin,
  ...env.CORS_ORIGINS,
]);
