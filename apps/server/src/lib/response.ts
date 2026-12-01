/** Build the API envelope in one place for every JSON response. */
import type { ApiEnvelope, ApiMeta } from "@letsplay/shared";
import type { Response } from "express";
import type { AppError } from "./app-error";

/** Send a successful result with optional pagination. */
export function sendSuccess<T>(res: Response, data: T, meta?: ApiMeta) {
  const body: ApiEnvelope<T> = { success: true, data, meta };
  res.json(body);
}

/** Send a public error and the correlation id. */
export function sendError(res: Response, error: AppError) {
  const body: ApiEnvelope<never> = {
    success: false,
    error: {
      code: error.code,
      message: error.message,
      details: error.details,
      requestId: res.locals.requestId,
    },
  };
  res.status(error.status).json(body);
}
