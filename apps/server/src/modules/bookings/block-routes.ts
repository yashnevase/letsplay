/** Host blocks take the same occupancy path as player holds. */
import { Router } from "express";
import { HOLD_REQUESTS_PER_MINUTE } from "../../constants/booking";
import { authenticate } from "../../middleware/authenticate";
import { csrfProtect } from "../../middleware/csrf-protect";
import { makeRateLimit } from "../../middleware/rateLimit";
import { requirePermission } from "../../middleware/require-permission";
import { validate } from "../../middleware/validate";
import { block, releaseBlock } from "./controller";
import { blockInput, bookingId, empty } from "./schema";

export const blockRoutes = Router();
blockRoutes.post(
  "/manage/resources/:id/blocks",
  authenticate,
  requirePermission("venue:manage:own"),
  csrfProtect,
  makeRateLimit(HOLD_REQUESTS_PER_MINUTE, { user: true }),
  validate(bookingId, "params"),
  validate(blockInput),
  block,
);
blockRoutes.delete(
  "/manage/bookings/:id",
  authenticate,
  requirePermission("venue:manage:own"),
  csrfProtect,
  validate(bookingId, "params"),
  validate(empty),
  releaseBlock,
);
