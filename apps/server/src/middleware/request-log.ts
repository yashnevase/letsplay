/** Log route templates and timing without recording HTTP payloads. */
import type { RequestHandler } from "express";
import { logger } from "../lib/logger";

export const requestLog: RequestHandler = (req, res, next) => {
  const start = performance.now();
  res.once("finish", () => {
    const route = res.locals.logRoute ?? req.route?.path ?? "unmatched";
    logger.info(
      {
        requestId: res.locals.requestId,
        route,
        status: res.statusCode,
        durationMs: Math.round(performance.now() - start),
      },
      "request completed",
    );
  });
  next();
};
