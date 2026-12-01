/** Record validated diagnostics and acknowledge the report. */
import type { RequestHandler } from "express";
import { logger } from "../../lib/logger";
import { sendSuccess } from "../../lib/response";
import { clientErrorSchema } from "./schema";

export const recordClientError: RequestHandler = (_req, res) => {
  const { requestId: relatedRequestId, ...report } = clientErrorSchema.parse(
    res.locals.input,
  );
  logger.warn(
    {
      ...report,
      source: "client",
      requestId: res.locals.requestId,
      relatedRequestId,
    },
    "browser error",
  );
  sendSuccess(res.status(202), { accepted: true });
};
