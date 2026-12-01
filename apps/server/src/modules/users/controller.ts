/** Serve the authenticated user's profile and their effective permissions. */
import { permissionMap } from "@letsplay/shared";
import type { RequestHandler } from "express";
import { sendSuccess } from "../../lib/response";
import { setAccess } from "../../lib/session-cookies";
import { actor } from "../../middleware/authenticate";
import { change } from "../auth/schema";
import { changePassword } from "../auth/service";
import { profileUpdate } from "./schema";
import { getAccount, patchAccount } from "./service";

export const get: RequestHandler = async (_req, res) =>
  sendSuccess(res, await getAccount(actor(res).id));
export const patch: RequestHandler = async (_req, res) =>
  sendSuccess(
    res,
    await patchAccount(actor(res).id, profileUpdate.parse(res.locals.input)),
  );
export const permissions: RequestHandler = (_req, res) => {
  const { role } = actor(res);
  sendSuccess(res, { role, permissions: permissionMap[role] });
};
export const changeCredential: RequestHandler = async (_req, res) => {
  const current = actor(res);
  const input = change.parse(res.locals.input);
  const user = await changePassword(
    current,
    input.currentPassword,
    input.newPassword,
  );
  setAccess(res, user, current.family);
  sendSuccess(res, { changed: true });
};
