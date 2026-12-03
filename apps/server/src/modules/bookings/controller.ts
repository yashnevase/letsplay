/** Use owner identity from the session and distinguish creation from replay. */
import type { RequestHandler } from "express";
import { AppError } from "../../lib/app-error";
import { createId } from "../../lib/ids";
import { sendSuccess } from "../../lib/response";
import { actor } from "../../middleware/authenticate";
import { idempotencyKey, type HoldInput } from "./schema";
import { bookingService } from "./service";

export const hold: RequestHandler = async (req, res) => {
  const key = idempotencyKey.safeParse(req.get("Idempotency-Key"));
  if (!key.success)
    throw new AppError("VALIDATION", 400, "Valid Idempotency-Key is required");
  const result = await bookingService.hold(
    actor(res).id,
    res.locals.input as HoldInput,
    key.data,
  );
  sendSuccess(res.status(result.created ? 201 : 200), result.booking);
};

export const cancel: RequestHandler = async (_req, res) =>
  sendSuccess(
    res,
    await bookingService.cancel(res.locals.params.id, actor(res).id),
  );

export const releaseBlock: RequestHandler = async (_req, res) =>
  sendSuccess(
    res,
    await bookingService.releaseBlock(res.locals.params.id, actor(res).id),
  );

export const block: RequestHandler = async (req, res) => {
  const key = idempotencyKey.safeParse(
    req.get("Idempotency-Key") ?? createId(),
  );
  if (!key.success)
    throw new AppError("VALIDATION", 400, "Invalid Idempotency-Key");
  const result = await bookingService.block(
    actor(res).id,
    {
      ...res.locals.input,
      resourceId: res.locals.params.id,
    },
    key.data,
  );
  sendSuccess(res.status(result.created ? 201 : 200), result.booking);
};
