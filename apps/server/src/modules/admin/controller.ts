/** Serve bounded administrative projections through the response envelope. */
import type { RequestHandler } from "express";
import { actor } from "../../middleware/authenticate";
import { sendSuccess } from "../../lib/response";
import {
  moderateUser,
  moderateVenue,
  overview,
  organizerLimits,
  records,
  venueStatus,
} from "./service";
export const summary: RequestHandler = async (_req, res) =>
  sendSuccess(res, await overview());
export const limits: RequestHandler = async (_req, res) =>
  sendSuccess(res, await organizerLimits(res.locals.params.id));
export function list(
  kind: "users" | "auditLog" | "applications" | "venues",
): RequestHandler {
  return async (_req, res) => {
    const { limit, cursor } = res.locals.input;
    const rows = await records(kind, limit, cursor);
    sendSuccess(res, rows.slice(0, limit), {
      hasMore: rows.length > limit,
      nextCursor: rows.length > limit ? rows[limit - 1]?.id : undefined,
    });
  };
}
export const venue: RequestHandler = async (_req, res) =>
  sendSuccess(res, await venueStatus(res.locals.params.id));
export const venueChange: RequestHandler = async (_req, res) =>
  sendSuccess(
    res,
    await moderateVenue(
      actor(res).id,
      res.locals.params.id,
      res.locals.input.status,
    ),
  );
export const userChange: RequestHandler = async (_req, res) =>
  sendSuccess(
    res,
    await moderateUser(actor(res), res.locals.params.id, res.locals.input),
  );
