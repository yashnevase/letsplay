/** Revalidate availability on every request so HTTP caching cannot extend its TTL. */
import type { RequestHandler } from "express";
import { sendSuccess } from "../../lib/response";
import { getSlots } from "./service";

export const slots: RequestHandler = async (_req, res) => {
  const grid = await getSlots(res.locals.params.id, res.locals.input.date);
  res.set("Cache-Control", "public, max-age=0, must-revalidate");
  sendSuccess(res, grid);
};
