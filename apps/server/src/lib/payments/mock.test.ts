/** Check the provider contract independently of the database and HTTP layer. */
import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { MockProvider } from "./mock";

const provider = new MockProvider("contract-test-secret");

describe("MockProvider", () => {
  it("accepts the exact callback and rejects invalid or altered identifiers", async () => {
    const order = await provider.createOrder({
      amountPaise: 35000,
      receipt: "test-order",
    });
    const signed = provider.simulate({ ...order, amountPaise: 35000 }, "paid");
    expect(signed.callback).toBeDefined();
    if (!signed.callback) throw new Error("Missing checkout proof");
    const key = createHmac("sha256", "contract-test-secret")
      .update("letsplay callback v1")
      .digest();
    expect(signed.callback.signature).toBe(
      createHmac("sha256", key)
        .update(order.orderId + "|" + signed.callback.paymentId)
        .digest("hex"),
    );
    expect(provider.verifySignature(signed.callback)).toBe(true);
    expect(
      provider.verifySignature({
        ...signed.callback,
        signature: "a".repeat(64),
      }),
    ).toBe(false);
    expect(
      provider.verifySignature({ ...signed.callback, signature: "bad" }),
    ).toBe(false);
    expect(
      provider.verifySignature({ ...signed.callback, orderId: "another" }),
    ).toBe(false);
    expect(
      provider.verifySignature({ ...signed.callback, paymentId: "another" }),
    ).toBe(false);
    expect(
      provider.verifyWebhook(signed.rawBody, signed.webhookSignature),
    ).toBe(true);
    expect(
      provider.verifyWebhook(
        Buffer.concat([signed.rawBody, Buffer.from(" ")]),
        signed.webhookSignature,
      ),
    ).toBe(false);
  });

  it("reuses deterministic receipts and refunds across retries", async () => {
    const params = { amountPaise: 35000, receipt: "test-order" };
    expect(await provider.createOrder(params)).toEqual(
      await provider.createOrder(params),
    );
    const refund = {
      paymentId: "p_test",
      amountPaise: 35000,
      idempotencyKey: "refund-test",
    };
    expect(await provider.refund(refund)).toEqual(
      await provider.refund(refund),
    );
  });
});
