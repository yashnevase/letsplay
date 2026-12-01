/** Strict inputs prevent price, provider, and settlement state from entering browser requests. */
import { z } from "zod";
import { INT_MAX } from "../../constants/booking";
import { PAYMENT, PAYMENT_CURRENCY } from "../../constants/payment";

const identifier = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[A-Za-z0-9_:-]+$/);
const signature = z.string().regex(/^[a-f0-9]{64}$/i);
const status = z.enum([PAYMENT.paid, PAYMENT.failed]);
export const orderInput = z
  .object({
    purpose: z.enum(["booking", "registration"]),
    refId: z.string().ulid(),
  })
  .strict();
export const verifyInput = z
  .object({ orderId: identifier, paymentId: identifier, signature })
  .strict();
export const webhookInput = z
  .object({
    eventId: identifier,
    orderId: identifier,
    paymentId: identifier,
    status,
    amountPaise: z.number().int().min(0).max(INT_MAX),
    currency: z.literal(PAYMENT_CURRENCY),
  })
  .strict();
export const simulateInput = z
  .object({ orderId: identifier, outcome: z.enum(["success", "failure"]) })
  .strict();
export type OrderInput = z.infer<typeof orderInput>;
export type VerifyInput = z.infer<typeof verifyInput>;
export type WebhookInput = z.infer<typeof webhookInput>;
