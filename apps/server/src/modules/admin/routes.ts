/** Separate public account access from administrative inspection and moderation. */
import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { csrfProtect } from "../../middleware/csrf-protect";
import { requirePermission } from "../../middleware/require-permission";
import { validate } from "../../middleware/validate";
import { empty, page, params } from "../community/schema";
import * as c from "./controller";
import * as s from "./schema";
export const adminRoutes = Router();
adminRoutes.get(
  "/organizers/:id/limits",
  authenticate,
  requirePermission("organizer:limits"),
  validate(params, "params"),
  validate(empty, "query"),
  c.limits,
);
const venue = requirePermission("venue:manage:any");
const users = requirePermission("user:moderate");
adminRoutes.get(
  "/venues",
  authenticate,
  venue,
  validate(page, "query"),
  c.list("venues"),
);
adminRoutes.get(
  "/overview",
  authenticate,
  requirePermission("admin:overview"),
  validate(empty, "query"),
  c.summary,
);
adminRoutes.get(
  "/users",
  authenticate,
  users,
  validate(page, "query"),
  c.list("users"),
);
adminRoutes.patch(
  "/users/:id",
  authenticate,
  users,
  csrfProtect,
  validate(params, "params"),
  validate(s.userUpdate),
  c.userChange,
);
adminRoutes.get(
  "/venues/:id/status",
  authenticate,
  venue,
  validate(params, "params"),
  validate(empty, "query"),
  c.venue,
);
adminRoutes.patch(
  "/venues/:id/status",
  authenticate,
  venue,
  csrfProtect,
  validate(params, "params"),
  validate(s.venueUpdate),
  c.venueChange,
);
adminRoutes.get(
  "/organizer-applications",
  authenticate,
  requirePermission("organizer:review"),
  validate(page, "query"),
  c.list("applications"),
);
adminRoutes.get(
  "/audit",
  authenticate,
  requirePermission("audit:view"),
  validate(page, "query"),
  c.list("auditLog"),
);
