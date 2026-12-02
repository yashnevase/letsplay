/** Apply session, browser integrity and permission checks to tournament writes. */
import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { csrfProtect } from "../../middleware/csrf-protect";
import { requirePermission } from "../../middleware/require-permission";
import { validate } from "../../middleware/validate";
import * as controller from "./controller";
import {
  createInput,
  params,
  empty,
  registrationInput,
  resultInput,
} from "./schema";

export const tournamentRoutes = Router();
const browser = [authenticate, csrfProtect];
const manage = requirePermission("tournament:manage:own");
tournamentRoutes.post(
  "/manage/tournaments",
  ...browser,
  requirePermission("tournament:create"),
  validate(createInput),
  controller.create,
);
tournamentRoutes.post(
  "/manage/tournaments/:id/open-registration",
  ...browser,
  manage,
  validate(params, "params"),
  validate(empty),
  controller.open,
);
tournamentRoutes.post(
  "/tournaments/:id/register",
  ...browser,
  requirePermission("booking:manage:own"),
  validate(params, "params"),
  validate(registrationInput),
  controller.register,
);
tournamentRoutes.post(
  "/manage/matches/:id/result",
  ...browser,
  manage,
  validate(params, "params"),
  validate(resultInput),
  controller.result,
);
