/** Apply session, browser integrity and permission checks to tournament writes. */
import { Router } from "express";
import { z } from "zod";
import { page } from "../community/schema";
import { getTournament, listManaged, listPublic } from "./discovery/controller";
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
const slug = z
  .string()
  .min(1)
  .max(191)
  .regex(/^[a-z0-9-]+$/);
tournamentRoutes.get(
  "/tournaments",
  validate(
    page.extend({
      sport: slug.optional(),
      city: slug.optional(),
      status: z
        .enum(["registration_open", "scheduled", "live", "completed"])
        .optional(),
    }),
    "query",
  ),
  listPublic,
);
tournamentRoutes.get(
  "/tournaments/:slug",
  validate(z.object({ slug }).strict(), "params"),
  getTournament,
);
tournamentRoutes.get(
  "/manage/tournaments",
  authenticate,
  requirePermission("tournament:manage:own"),
  validate(page, "query"),
  listManaged,
);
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
