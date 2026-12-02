/** Translate validated tournament actions into the shared response envelope. */
import type { RequestHandler } from "express";
import { sendSuccess } from "../../lib/response";
import { actor } from "../../middleware/authenticate";
import { createTournament, openRegistration, registerTeam } from "./service";
import { enterResult } from "./result-service";

export const create: RequestHandler = async (_req, res) =>
  sendSuccess(
    res.status(201),
    await createTournament(actor(res), res.locals.input),
  );
export const open: RequestHandler = async (_req, res) =>
  sendSuccess(res, await openRegistration(actor(res), res.locals.params.id));
export const register: RequestHandler = async (_req, res) =>
  sendSuccess(
    res.status(201),
    await registerTeam(res.locals.params.id, actor(res).id, res.locals.input),
  );
export const result: RequestHandler = async (_req, res) =>
  sendSuccess(
    res,
    await enterResult(actor(res), res.locals.params.id, res.locals.input),
  );
