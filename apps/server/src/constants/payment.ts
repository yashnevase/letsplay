/** Keep persisted payment states separate from client-facing outcomes. */
export const PAYMENT = {
  created: "created",
  paid: "paid",
  failed: "failed",
  refunded: "refunded",
} as const;
export const REFUND = { pending: "pending", succeeded: "succeeded" } as const;
export const REFUND_REASON = {
  expired: "HOLD_EXPIRED",
  cancelled: "BOOKING_CANCELLED",
  duplicate: "DUPLICATE_PAYMENT",
} as const;
export const PAYMENT_CURRENCY = "INR";
export const MOCK_PROVIDER = "mock";
export const PAYMENT_SIGNATURE_HEADER = "X-Payment-Signature";
export const PAYMENT_WEBHOOK_LIMIT = "64kb";
export const PAYMENT_REQUESTS_PER_MINUTE = 20;
export const REFUND_POLL_MS = 5_000;
export const REFUND_BATCH = 20;
