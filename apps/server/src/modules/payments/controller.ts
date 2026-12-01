/** Send safe checkout results and keep webhook responses independent of session cookies. */
import type { RequestHandler } from "express";
import { PAYMENT_SIGNATURE_HEADER } from "../../constants/payment";
import { AppError } from "../../lib/app-error";
import type { PaymentProvider } from "../../lib/payments/provider";
import { sendSuccess } from "../../lib/response";
import { actor } from "../../middleware/authenticate";
import { idempotencyKey } from "../bookings/schema";
import { createPaymentOrder, requireProvider } from "./order-service";
import { orderInput, simulateInput, verifyInput } from "./schema";
import { simulatePayment } from "./service";
import { paymentResult } from "./result-service";
import { acceptWebhook, verifyCheckout } from "./settlement-service";

export function paymentController(provider: PaymentProvider | null) {
  const order: RequestHandler = async (req, res) => {
    const key = idempotencyKey.safeParse(req.get("Idempotency-Key"));
    if (!key.success)
      throw new AppError(
        "VALIDATION",
        400,
        "Valid Idempotency-Key is required",
      );
    const result = await createPaymentOrder(
      requireProvider(provider),
      actor(res).id,
      orderInput.parse(res.locals.input),
      key.data,
    );
    sendSuccess(res, {
      ...result,
      ...(await paymentResult(requireProvider(provider), result.orderId)),
    });
  };
  const verify: RequestHandler = async (_req, res) => {
    const result = await verifyCheckout(
      requireProvider(provider),
      actor(res).id,
      verifyInput.parse(res.locals.input),
    );
    sendSuccess(res, result);
  };
  const webhook: RequestHandler = async (req, res) => {
    await acceptWebhook(
      requireProvider(provider),
      req.body,
      req.get(PAYMENT_SIGNATURE_HEADER),
    );
    sendSuccess(res, { accepted: true });
  };
  const simulate: RequestHandler = async (_req, res) => {
    const { orderId, outcome } = simulateInput.parse(res.locals.input);
    sendSuccess(
      res,
      await simulatePayment(provider, actor(res).id, orderId, outcome),
    );
  };
  return { order, verify, webhook, simulate };
}
