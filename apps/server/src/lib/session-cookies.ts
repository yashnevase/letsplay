/** Refresh cookies are scoped to auth endpoints and all token cookies are HttpOnly. */
import type { CookieOptions, Response } from "express";
import { env } from "../config/env";
import { AUTH_PATH, COOKIE, DAY, MINUTE } from "../constants/auth";
import { signAccess } from "./access-token";
import { opaqueToken, signedNonce } from "./credentials";

const base: CookieOptions = {
  sameSite: "lax",
  secure: env.COOKIE_SECURE,
  path: "/",
};
const httpOnly = { ...base, httpOnly: true };
const refreshOptions = { ...httpOnly, path: AUTH_PATH };

export function issueCsrf(res: Response) {
  const token = signedNonce("csrf", opaqueToken());
  res.cookie(COOKIE.csrf, token, {
    ...base,
    maxAge: env.REFRESH_TTL_DAYS * DAY,
  });
  return token;
}

export function setAccess(
  res: Response,
  user: Parameters<typeof signAccess>[0],
  family: string,
) {
  res.cookie(COOKIE.access, signAccess(user, family), {
    ...httpOnly,
    maxAge: env.JWT_ACCESS_TTL_MINUTES * MINUTE,
  });
}

export function setSession(
  res: Response,
  session: {
    user: Parameters<typeof signAccess>[0];
    family: string;
    token: string;
    expiresAt: Date;
  },
) {
  setAccess(res, session.user, session.family);
  res.cookie(COOKIE.refresh, session.token, {
    ...refreshOptions,
    expires: session.expiresAt,
  });
}

export function clearSession(res: Response) {
  res.clearCookie(COOKIE.access, httpOnly);
  res.clearCookie(COOKIE.refresh, refreshOptions);
  res.clearCookie(COOKIE.csrf, base);
}
