/** Only organizers and authorized admins can draft or publish scoped tournament fixtures. */
import { json, Router } from "express";
import { BODY_LIMIT } from "../../constants/http";
import {
  SCHEDULE_BODY_LIMIT,
  SCHEDULE_REQUEST_LIMIT,
} from "../../constants/schedule";
import { authenticate } from "../../middleware/authenticate";
import { csrfProtect } from "../../middleware/csrf-protect";
import { makeRateLimit } from "../../middleware/rateLimit";
import { requirePermission } from "../../middleware/require-permission";
import { validate } from "../../middleware/validate";
import * as controller from "./controller";
import { generateInput, params, publishInput, repairInput } from "./schema";

export function scheduleRoutes() {
  const router = Router();
  const path = "/manage/tournaments/:id/schedule";
  const access = [
    authenticate,
    requirePermission("tournament:manage:own"),
    csrfProtect,
    makeRateLimit(SCHEDULE_REQUEST_LIMIT, { user: true }),
    validate(params, "params"),
  ];
  router.post(
    path + "/generate",
    ...access,
    json({ limit: BODY_LIMIT }),
    validate(generateInput),
    controller.generate,
  );
  router.post(
    path + "/repair",
    ...access,
    json({ limit: BODY_LIMIT }),
    validate(repairInput),
    controller.repair,
  );
  // A complete 64-team round robin needs more space than a typical API mutation.
  router.post(
    path + "/publish",
    ...access,
    json({ limit: SCHEDULE_BODY_LIMIT }),
    validate(publishInput),
    controller.publish,
  );
  return router;
}
