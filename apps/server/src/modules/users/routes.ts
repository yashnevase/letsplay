/** Mount only self-service account actions in the v1 profile namespace. */
import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { csrfProtect } from "../../middleware/csrf-protect";
import { makeRateLimit } from "../../middleware/rateLimit";
import { requirePermission } from "../../middleware/require-permission";
import { validate } from "../../middleware/validate";
import { change, empty } from "../auth/schema";
import * as controller from "./controller";
import { profileUpdate } from "./schema";

const router = Router();
const guard = [authenticate, requirePermission("account:manage")];
router.get("/", validate(empty, "query"), ...guard, controller.get);
router.patch(
  "/",
  validate(profileUpdate),
  ...guard,
  csrfProtect,
  controller.patch,
);
router.get(
  "/permissions",
  validate(empty, "query"),
  ...guard,
  controller.permissions,
);
router.post(
  "/change-password",
  makeRateLimit(10),
  validate(change),
  ...guard,
  csrfProtect,
  controller.changeCredential,
);
export { router as userRoutes };
