/** Keep staff review and limits permissions separate from self-service applications. */
import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { csrfProtect } from "../../middleware/csrf-protect";
import { requirePermission } from "../../middleware/require-permission";
import { validate } from "../../middleware/validate";
import { empty } from "../auth/schema";
import * as controller from "./controller";
import * as schema from "./schema";

const router = Router();
const admin = Router();
const apply = [authenticate, requirePermission("organizer:apply")];
const review = [authenticate, requirePermission("organizer:review")];
router.post(
  "/apply",
  validate(schema.apply),
  ...apply,
  csrfProtect,
  controller.apply,
);
router.get("/application", validate(empty, "query"), ...apply, controller.own);
admin.get(
  "/organizer-applications/:id",
  validate(empty, "query"),
  validate(schema.applicationParams, "params"),
  ...review,
  controller.application,
);
admin.patch(
  "/organizer-applications/:id",
  validate(schema.review),
  validate(schema.applicationParams, "params"),
  ...review,
  csrfProtect,
  controller.decision,
);
admin.patch(
  "/organizers/:userId/limits",
  validate(schema.limits),
  validate(schema.organizerParams, "params"),
  authenticate,
  requirePermission("organizer:limits"),
  csrfProtect,
  controller.limits,
);
export { router as organizerRoutes, admin as organizerAdminRoutes };
