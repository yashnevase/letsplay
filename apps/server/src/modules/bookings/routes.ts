/** Player hold and cancellation writes require a session, ownership and CSRF. */
import { Router } from "express";
import { z } from "zod";
import { HOLD_REQUESTS_PER_MINUTE } from "../../constants/booking";
import { authenticate } from "../../middleware/authenticate";
import { csrfProtect } from "../../middleware/csrf-protect";
import { makeRateLimit } from "../../middleware/rateLimit";
import { requirePermission } from "../../middleware/require-permission";
import { validate } from "../../middleware/validate";
import * as controller from "./controller";
import { bookingId, empty, holdInput } from "./schema";
import { page } from "../community/schema";
import { booking, mine, venueBookings } from "./read/controller";
export const managedBookingRoutes = Router().get(
  "/manage/bookings",
  authenticate,
  requirePermission("booking:view:own"),
  validate(page, "query"),
  venueBookings,
);

export function bookingRoutes() {
  const router = Router();
  const read = [authenticate, requirePermission("booking:manage:own")];
  const key = z.object({ key: z.string().ulid() }).strict();
  router.get("/mine", ...read, validate(page, "query"), mine);
  router.get(
    "/holds/:key",
    ...read,
    validate(key, "params"),
    validate(empty, "query"),
    booking(true),
  );
  router.get(
    "/:key",
    ...read,
    validate(
      z
        .object({
          key: z
            .string()
            .min(1)
            .max(40)
            .regex(/^[A-Z0-9-]+$/),
        })
        .strict(),
      "params",
    ),
    validate(empty, "query"),
    booking(),
  );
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
