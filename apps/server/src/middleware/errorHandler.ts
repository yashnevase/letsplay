/** Convert unexpected errors into safe envelopes at the HTTP boundary. */
import type { ErrorRequestHandler } from "express";
import { AppError } from "../lib/app-error";
import { errorFrames, logger } from "../lib/logger";
import { sendError } from "../lib/response";

export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof AppError) return sendError(res, error);
  if (error?.type === "entity.parse.failed") {
    return sendError(res, new AppError("VALIDATION", 400, "Malformed JSON"));
  }
  if (error?.type === "entity.too.large") {
    return sendError(
      res,
      new AppError("VALIDATION", 413, "Request body too large"),
    );
  }
  logger.error(
    { requestId: res.locals.requestId, stack: errorFrames(error) },
    "request failed",
  );
  sendError(res, new AppError("INTERNAL", 500, "Internal server error"));
};
