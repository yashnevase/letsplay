/** The simulator issues proofs only for an order owned by the authenticated buyer. */
import { PAYMENT } from "../../constants/payment";
import { AppError } from "../../lib/app-error";
import { MockProvider } from "../../lib/payments/mock";
import type { PaymentProvider } from "../../lib/payments/provider";
import { findOrder } from "./order-service";
import { acceptWebhook } from "./settlement-service";

export async function simulatePayment(
  provider: PaymentProvider | null,
  userId: string,
  orderId: string,
  outcome: "success" | "failure",
) {
  if (!(provider instanceof MockProvider))
    throw new AppError("NOT_FOUND", 404, "Not found");
  const order = await findOrder(provider, orderId, userId);
  const status = outcome === "success" ? PAYMENT.paid : PAYMENT.failed;
  const proof = provider.simulate(
    { orderId: order.providerOrderId, amountPaise: order.amountPaise },
    status,
  );
  const result = await acceptWebhook(
    provider,
    proof.rawBody,
    proof.webhookSignature,
  );
  return { ...result, callback: proof.callback };
}
