/** Keep public and organizer listing permission checks at their route boundaries. */
import type { RequestHandler } from "express";
import { actor } from "../../../middleware/authenticate";
import { sendSuccess } from "../../../lib/response";
import { detail, list, managed } from "./service";
export const listPublic: RequestHandler = async (_req, res) => {
  const { data, meta } = await list(res.locals.input);
  sendSuccess(res, data, meta);
};
export const getTournament: RequestHandler = async (_req, res) =>
  sendSuccess(res, await detail(res.locals.params.slug));
export const listManaged: RequestHandler = async (_req, res) => {
  const { limit, cursor } = res.locals.input;
  const { data, meta } = await managed(actor(res), limit, cursor);
  sendSuccess(res, data, meta);
};
