/** Keep log fields explicit so cookies, bodies and query strings stay out of stdout. */
import pino from "pino";
import { env } from "../config/env";

export const logger = pino({
  level: env.LOG_LEVEL,
  redact: [
    "authorization",
    "cookie",
    "password",
    "token",
    "headers.authorization",
    "headers.cookie",
  ],
});

/** Preserve diagnostic frames while dropping exception messages and local paths. */
export function errorFrames(value: unknown): string[] {
  if (!(value instanceof Error)) return [];
  return (value.stack ?? "")
    .split("\n")
    .filter((line) => /^\s*at /.test(line))
    .slice(0, 10)
    .map((line) =>
      line.replace(/(?:file:\/\/\/)?[^\s(]*[/\\]([^/\\\s)]+:\d+:\d+)/g, "$1"),
    );
}
