/** Player hold and cancellation writes require a session, ownership and CSRF. */
import { Router } from "express";
import { HOLD_REQUESTS_PER_MINUTE } from "../../constants/booking";
import { authenticate } from "../../middleware/authenticate";
import { csrfProtect } from "../../middleware/csrf-protect";
import { makeRateLimit } from "../../middleware/rateLimit";
import { requirePermission } from "../../middleware/require-permission";
import { validate } from "../../middleware/validate";
import * as controller from "./controller";
import { bookingId, empty, holdInput } from "./schema";

export function bookingRoutes() {
  const router = Router();
  const guard = [
    authenticate,
    requirePermission("booking:manage:own"),
    csrfProtect,
  ];
  router.post(
    "/hold",
    validate(holdInput),
    ...guard,
    makeRateLimit(HOLD_REQUESTS_PER_MINUTE, { user: true }),
    controller.hold,
  );
  router.post(
    "/:id/cancel",
    validate(bookingId, "params"),
    validate(empty),
    ...guard,
    controller.cancel,
  );
  return router;
}
