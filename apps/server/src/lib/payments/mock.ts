/** Deterministic test gateway identifiers make external retries side-effect free. */
import { createHmac, timingSafeEqual } from "node:crypto";
import {
  MOCK_PROVIDER,
  PAYMENT,
  PAYMENT_CURRENCY,
} from "../../constants/payment";
import type { PaymentProvider } from "./provider";

type Outcome = typeof PAYMENT.paid | typeof PAYMENT.failed;

export class MockProvider implements PaymentProvider {
  readonly name = MOCK_PROVIDER;
  private readonly callbackKey: Buffer;
  private readonly identifierKey: Buffer;

  constructor(private readonly webhookSecret: string) {
    this.callbackKey = createHmac("sha256", webhookSecret)
      .update("letsplay callback v1")
      .digest();
    this.identifierKey = createHmac("sha256", webhookSecret)
      .update("letsplay identifiers v1")
      .digest();
  }

  async createOrder({ receipt }: { amountPaise: number; receipt: string }) {
    return { orderId: this.identifier("order", receipt) };
  }

  verifySignature({
    orderId,
    paymentId,
    signature,
  }: {
    orderId: string;
    paymentId: string;
    signature: string;
  }) {
    return matches(this.signCallback(orderId, paymentId), signature);
  }

  verifyWebhook(rawBody: Buffer, signature: string) {
    return matches(this.signWebhook(rawBody), signature);
  }

  async refund(input: {
    paymentId: string;
    amountPaise: number;
    idempotencyKey: string;
  }) {
    return { refundId: this.identifier("refund", JSON.stringify(input)) };
  }

  /** Generate the same signed raw event and checkout callback a gateway would supply. */
  simulate(order: { orderId: string; amountPaise: number }, status: Outcome) {
    const { orderId, amountPaise } = order;
    const paymentId = this.identifier("payment", orderId);
    const event = {
      eventId: this.identifier("event", orderId + ":" + status),
      orderId,
      paymentId,
      status,
      amountPaise,
      currency: PAYMENT_CURRENCY,
    };
    const rawBody = Buffer.from(JSON.stringify(event));
    return {
      rawBody,
      webhookSignature: this.signWebhook(rawBody).toString("hex"),
      callback:
        status === PAYMENT.paid
          ? {
              orderId,
              paymentId,
              signature: this.signCallback(orderId, paymentId).toString("hex"),
            }
          : undefined,
    };
  }

  private signCallback(orderId: string, paymentId: string) {
    return createHmac("sha256", this.callbackKey)
      .update(orderId + "|" + paymentId)
      .digest();
  }

  private signWebhook(rawBody: Buffer) {
    return createHmac("sha256", this.webhookSecret).update(rawBody).digest();
  }

  private identifier(kind: string, input: string) {
    return (
      "mock_" +
      kind +
      "_" +
      createHmac("sha256", this.identifierKey)
        .update(kind + ":" + input)
        .digest("hex")
    );
  }
}

function matches(expected: Buffer, value: string) {
  if (!/^[a-f0-9]{64}$/i.test(value)) return false;
  return timingSafeEqual(expected, Buffer.from(value, "hex"));
}
