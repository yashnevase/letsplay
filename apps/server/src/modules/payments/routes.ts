/** Run the signature-authenticated raw webhook before all JSON parsers. */
import express, { Router } from "express";
import { BODY_LIMIT } from "../../constants/http";
import {
  PAYMENT_REQUESTS_PER_MINUTE,
  PAYMENT_WEBHOOK_LIMIT,
} from "../../constants/payment";
import { MockProvider } from "../../lib/payments/mock";
import type { PaymentProvider } from "../../lib/payments/provider";
import { authenticate } from "../../middleware/authenticate";
import { csrfProtect } from "../../middleware/csrf-protect";
import { notFound } from "../../middleware/notFound";
import { makeRateLimit } from "../../middleware/rateLimit";
import { requirePermission } from "../../middleware/require-permission";
import { validate } from "../../middleware/validate";
import { paymentController } from "./controller";
import { orderInput, simulateInput, verifyInput } from "./schema";

export function paymentRoutes(provider: PaymentProvider | null) {
  const router = Router();
  const controller = paymentController(provider);
  const json = express.json({ limit: BODY_LIMIT });
  const raw = express.raw({
    type: "application/json",
    limit: PAYMENT_WEBHOOK_LIMIT,
    inflate: false,
  });
  const guard = [
    authenticate,
    requirePermission("booking:manage:own"),
    csrfProtect,
    makeRateLimit(PAYMENT_REQUESTS_PER_MINUTE, { user: true }),
  ];
  router.post("/payments/webhook", raw, controller.webhook);
  router.post(
    "/payments/order",
    json,
    validate(orderInput),
    ...guard,
    controller.order,
  );
  router.post(
    "/payments/verify",
    json,
    validate(verifyInput),
    ...guard,
    controller.verify,
  );
  if (provider instanceof MockProvider) {
    router.post(
      "/payments/mock/simulate",
      json,
      validate(simulateInput),
      ...guard,
      controller.simulate,
    );
  } else {
    router.all("/payments/mock/simulate", notFound);
  }
  return router;
}
