/** Translate account operations into cookie changes and safe response envelopes. */
import type { RequestHandler } from "express";
import { COOKIE } from "../../constants/auth";
import { clearSession, issueCsrf, setSession } from "../../lib/session-cookies";
import { sendSuccess } from "../../lib/response";
import { actor } from "../../middleware/authenticate";
import * as schema from "./schema";
import { redeemToken, requestReset, signupAccount } from "./service";
import { loginSession, logoutSession, refreshSession } from "./session-service";

export const csrf: RequestHandler = (_req, res) =>
  sendSuccess(res, { csrfToken: issueCsrf(res) });
export const signup: RequestHandler = async (_req, res) => {
  await signupAccount(schema.signup.parse(res.locals.input));
  sendSuccess(res, { accepted: true });
};
export const login: RequestHandler = async (req, res) => {
  const input = schema.login.parse(res.locals.input);
  const session = await loginSession(
    input.email,
    input.password,
    req.ip ?? "unknown",
  );
  setSession(res, session);
  sendSuccess(res, { csrfToken: issueCsrf(res) });
};
export const refresh: RequestHandler = async (req, res) => {
  const session = await refreshSession(req.cookies[COOKIE.refresh]);
  setSession(res, session);
  sendSuccess(res, { refreshed: true });
};
export const logout: RequestHandler = async (_req, res) => {
  const user = actor(res);
  await logoutSession(user.id, user.family);
  clearSession(res);
  sendSuccess(res, { signedOut: true });
};
export const forgot: RequestHandler = async (_req, res) => {
  await requestReset(schema.forgot.parse(res.locals.input).email);
  sendSuccess(res, { accepted: true });
};
export const verify: RequestHandler = async (_req, res) => {
  const { token, password } = schema.verify.parse(res.locals.input);
  await redeemToken(token, "verify_email", password);
  sendSuccess(res, { verified: true });
};
export const reset: RequestHandler = async (_req, res) => {
  const { token, password } = schema.reset.parse(res.locals.input);
  await redeemToken(token, "reset_password", password);
  clearSession(res);
  sendSuccess(res, { reset: true });
};
