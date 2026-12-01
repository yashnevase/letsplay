/** Accept anonymous diagnostics before login, with bounded fields and rate. */
import { json, Router } from "express";
import {
  CLIENT_ERROR_BODY_LIMIT,
  CLIENT_ERROR_LIMIT,
} from "../../constants/http";
import { makeRateLimit } from "../../middleware/rateLimit";
import { validate } from "../../middleware/validate";
import { recordClientError } from "./controller";
import { clientErrorSchema } from "./schema";

export const clientErrorRoutes = Router();
clientErrorRoutes.post(
  "/client-errors",
  makeRateLimit(CLIENT_ERROR_LIMIT),
  json({ limit: CLIENT_ERROR_BODY_LIMIT }),
  validate(clientErrorSchema),
  recordClientError,
);
