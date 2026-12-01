/** Apply common rate-limit headers and error responses. */
import { tokenHash } from "../lib/credentials";
import { rateLimit } from "express-rate-limit";
import { RATE_WINDOW_MS } from "../constants/http";
import { AppError } from "../lib/app-error";
import { sendError } from "../lib/response";

/** Create an isolated IP-based limiter for a public route group. */
export const makeRateLimit = (limit: number, options?: { email: true }) =>
  rateLimit({
    windowMs: RATE_WINDOW_MS,
    keyGenerator: options?.email
      ? (req, res) =>
          tokenHash((req.ip ?? "unknown") + ":" + res.locals.input.email)
      : undefined,
    limit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: (_req, res) =>
      sendError(res, new AppError("RATE_LIMITED", 429, "Too many requests")),
  });
