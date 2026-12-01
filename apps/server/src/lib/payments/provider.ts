/** Gateways own signature formats and external calls. Services own local settlement. */
export interface PaymentProvider {
  readonly name: string;
  createOrder(input: {
    amountPaise: number;
    receipt: string;
  }): Promise<{ orderId: string }>;
  verifySignature(input: {
    orderId: string;
    paymentId: string;
    signature: string;
  }): boolean;
  verifyWebhook(rawBody: Buffer, signature: string): boolean;
  refund(input: {
    paymentId: string;
    amountPaise: number;
    idempotencyKey: string;
  }): Promise<{ refundId: string }>;
}
