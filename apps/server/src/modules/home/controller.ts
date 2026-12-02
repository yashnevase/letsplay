/** Serve the fixed home rails with public revalidation. */
import type { RequestHandler } from "express";
import { sendSuccess } from "../../lib/response";
import { home } from "./service";
export const get: RequestHandler = async (_req, res) => {
  const data = await home();
  res.set("Cache-Control", "public, max-age=30");
  sendSuccess(res, data);
};
