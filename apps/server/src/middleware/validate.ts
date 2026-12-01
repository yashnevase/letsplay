/** Store parsed input separately from raw request data. */
import type { RequestHandler } from "express";
import type { ZodType } from "zod";
import { AppError } from "../lib/app-error";

/** Validate a route input and forward only safe issue metadata. */
export function validate(
  schema: ZodType,
  source: "body" | "query" | "params" = "body",
): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse(req[source] ?? {});
    if (!result.success) {
      return next(
        new AppError(
          "VALIDATION",
          400,
          "Invalid request",
          result.error.issues.map(({ path, code }) => ({ path, code })),
        ),
      );
    }
    if (source === "params") res.locals.params = result.data;
    else res.locals.input = result.data;
    next();
  };
}
