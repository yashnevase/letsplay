/** Keep request details at the HTTP boundary. */
import type { RequestHandler } from "express";
import { actor } from "../../middleware/authenticate";
import { sendSuccess } from "../../lib/response";
import {
  listEditorial,
  visibleAnnouncements,
  writeAnnouncement,
  writeBanner,
} from "./service";
export const announcements: RequestHandler = async (_req, res) =>
  sendSuccess(res, await visibleAnnouncements(res.locals.input));
export function list(kind: "announcement" | "banner"): RequestHandler {
  return async (_req, res) => {
    const { limit, cursor } = res.locals.input;
    const rows: { id: string }[] = await listEditorial(kind, limit, cursor);
    sendSuccess(res, rows.slice(0, limit), {
      hasMore: rows.length > limit,
      nextCursor: rows.length > limit ? rows[limit - 1]?.id : undefined,
    });
  };
}
export function announcement(owned: boolean): RequestHandler {
  return async (req, res) => {
    const id = actor(res).id;
    sendSuccess(
      res.status(req.method === "POST" ? 201 : 200),
      await writeAnnouncement(
        id,
        owned ? id : undefined,
        res.locals.params?.id,
        req.method === "DELETE" ? undefined : res.locals.input,
      ),
    );
  };
}
export const banner: RequestHandler = async (req, res) =>
  sendSuccess(
    res.status(req.method === "POST" ? 201 : 200),
    await writeBanner(
      actor(res).id,
      res.locals.params?.id,
      req.method === "DELETE" ? undefined : res.locals.input,
    ),
  );
