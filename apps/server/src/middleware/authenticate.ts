/** Verify the signed claims against the active database session and permission version. */
import type { RequestHandler, Response } from "express";
import { COOKIE } from "../constants/auth";
import { readAccess } from "../lib/access-token";
import { AppError } from "../lib/app-error";
import { authenticateSession } from "../modules/auth/session-service";

type Actor = Awaited<ReturnType<typeof authenticateSession>>;
export const actor = (res: Response): Actor => res.locals.actor;

export const authenticate: RequestHandler = async (req, res, next) => {
  const claims = readAccess(req.cookies[COOKIE.access]);
  if (!claims) throw new AppError("UNAUTHENTICATED", 401, "Sign in required");
  res.set("Cache-Control", "no-store");
  res.locals.actor = await authenticateSession(claims);
  next();
};
