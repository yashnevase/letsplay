/** Return public projections and the caller's own write results. */
import type { RequestHandler } from "express";
import { actor } from "../../middleware/authenticate";
import { sendSuccess } from "../../lib/response";
import {
  closeGame,
  createGame,
  decidePlace,
  listGames,
  listRequests,
  profile,
  requestPlace,
} from "./service";
export const list: RequestHandler = async (_req, res) => {
  const { data, meta } = await listGames(res.locals.input);
  sendSuccess(res, data, meta);
};
export const player: RequestHandler = async (_req, res) =>
  sendSuccess(res, await profile(res.locals.params.username));
export const create: RequestHandler = async (_req, res) =>
  sendSuccess(
    res.status(201),
    await createGame(actor(res).id, res.locals.input),
  );
export const request: RequestHandler = async (_req, res) =>
  sendSuccess(res, await requestPlace(res.locals.params.id, actor(res).id));
export const decide: RequestHandler = async (_req, res) =>
  sendSuccess(
    res,
    await decidePlace(
      res.locals.params.id,
      actor(res).id,
      res.locals.params.userId,
      res.locals.input.decision,
    ),
  );
export const requests: RequestHandler = async (_req, res) => {
  const { limit, cursor } = res.locals.input;
  const rows = await listRequests(
    res.locals.params.id,
    actor(res).id,
    limit,
    cursor,
  );
  sendSuccess(res, rows.slice(0, limit), {
    hasMore: rows.length > limit,
    nextCursor: rows.length > limit ? rows[limit - 1]?.id : undefined,
  });
};
export const close: RequestHandler = async (_req, res) =>
  sendSuccess(res, await closeGame(res.locals.params.id, actor(res).id));
