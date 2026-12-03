/** Serve protected receipts through the shared response envelope. */
import type { RequestHandler } from "express";
import { actor } from "../../../middleware/authenticate";
import { sendSuccess } from "../../../lib/response";
import { history, managed, receipt } from "./service";
export const venueBookings: RequestHandler = async (_req, res) => {
  const { limit, cursor } = res.locals.input;
  const { data, meta } = await managed(actor(res), limit, cursor);
  sendSuccess(res, data, meta);
};
export const mine: RequestHandler = async (_req, res) => {
  const { limit, cursor } = res.locals.input;
  const { data, meta } = await history(actor(res).id, limit, cursor);
  sendSuccess(res, data, meta);
};
export function booking(hold = false): RequestHandler {
  return async (_req, res) =>
    sendSuccess(res, await receipt(actor(res).id, res.locals.params.key, hold));
}
