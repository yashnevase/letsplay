/** Use server-generated ids so untrusted headers cannot pollute logs. */
import type { RequestHandler } from "express";
import { REQUEST_ID_HEADER } from "../constants/http";
import { createId } from "../lib/ids";

export const requestId: RequestHandler = (_req, res, next) => {
  res.locals.requestId = createId();
  res.setHeader(REQUEST_ID_HEADER, res.locals.requestId);
  next();
};
