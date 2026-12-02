/** Host blocks take the same occupancy path as player holds. */
import { Router } from "express";
import { HOLD_REQUESTS_PER_MINUTE } from "../../constants/booking";
import { authenticate } from "../../middleware/authenticate";
import { csrfProtect } from "../../middleware/csrf-protect";
import { makeRateLimit } from "../../middleware/rateLimit";
import { requirePermission } from "../../middleware/require-permission";
import { validate } from "../../middleware/validate";
import { block } from "./controller";
import { blockInput, bookingId } from "./schema";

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
