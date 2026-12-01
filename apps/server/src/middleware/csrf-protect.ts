/** Require a trusted browser origin and a matching, service-issued CSRF token. */
import type { RequestHandler } from "express";
import { trustedOrigins } from "../config/env";
import { COOKIE, CSRF_HEADER } from "../constants/auth";
import { AppError } from "../lib/app-error";
import { equalSecret, signedNonce } from "../lib/credentials";

export const csrfProtect: RequestHandler = (req, _res, next) => {
  const origin = req.get("Origin");
  const header = req.get(CSRF_HEADER);
  const cookie: unknown = req.cookies[COOKIE.csrf];
  const nonce = header?.split(".")[0];
  if (
    !origin ||
    !trustedOrigins.has(origin) ||
    !header ||
    !nonce ||
    !/^[A-Za-z0-9_-]{43}\.[A-Za-z0-9_-]{43}$/.test(header) ||
    typeof cookie !== "string" ||
    !equalSecret(header, cookie) ||
    !equalSecret(header, signedNonce("csrf", nonce))
  ) {
    throw new AppError("CSRF_INVALID", 403, "Invalid CSRF token or origin");
  }
  next();
};
