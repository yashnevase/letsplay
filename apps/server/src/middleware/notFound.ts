/** Give missing routes the same failure envelope as other API errors. */
import type { RequestHandler } from "express";
import { AppError } from "../lib/app-error";

export const notFound: RequestHandler = (_req, _res, next) =>
  next(new AppError("NOT_FOUND", 404, "Not found"));
