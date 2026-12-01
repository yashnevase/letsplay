---
name: mock-payments
description: Use for checkout, payment gateway abstraction, webhooks, signature verification, refunds. Implements a clearly-labelled test gateway that mirrors real gateway flow.
---

# Mock (test-mode) payments

Goal: behave like a real gateway so swapping is a config change, while being honest that no money moves.

## Interface
```ts
interface PaymentProvider {
  createOrder(input: { amountPaise: number; receipt: string }): Promise<{ orderId: string }>;
  verifyCallback(p: { orderId: string; paymentId: string; signature: string }): boolean;
  verifyWebhook(rawBody: Buffer, signatureHeader: string): boolean;
  refund(paymentId: string, amountPaise: number): Promise<{ refundId: string }>;
}
```
`MockProvider` (default) and an optional `RazorpayTestProvider` implement it. Select with `PAYMENT_PROVIDER=mock|razorpay_test`.

## Mock flow (mirrors Razorpay Standard Checkout)
1. Server creates a `payments` row (`created`) + provider order → returns `orderId`.
2. Web shows an in-app test checkout (card/UPI tabs, test card hint, **"TEST MODE — no real money" banner**), with buttons to simulate *success* and *failure*.
3. On success the mock "gateway" produces `paymentId` and `signature = HMAC_SHA256(secret, orderId + "|" + paymentId)` — the same construction Razorpay documents for checkout verification.
4. Browser posts `{orderId, paymentId, signature}` to `POST /api/payments/verify`; server **recomputes the signature with a constant-time compare** using the order id from its own DB, never the client's.
5. The mock also POSTs a signed webhook to `/api/payments/webhook` (raw body, HMAC header). Webhook and verify may both arrive — handle idempotently.
6. On verified success: payment `paid` and booking/registration `confirmed` in **one transaction**. If the hold already expired: mark payment `paid`, booking `expired`, auto-create refund, tell the user.

## Rules
- Amounts are integer paise, taken from the DB, never from the client.
- Payment status only moves forward: `created → paid | failed`, `paid → refunded`.
- Store `provider_order_id` unique; webhook events keyed by event id to dedupe.
- Never log secrets or full signatures. The UI never shows the secret.

## Optional real test mode (Razorpay)
Use test keys (`rzp_test_…`), Orders API, `checkout.js`, server-side signature verification, webhooks. Keys live only in env vars. Add only if Day 3 has slack; the mock is enough for the demo and the interface proves the swap.

## Tests required
Valid/invalid/tampered signature, replayed webhook, verify-then-webhook ordering both ways, amount tampering, expired-hold-after-payment refund.

## Swapping in a real gateway (Razorpay example)
Implement `RazorpayProvider` against the same interface: create order (amount in paise), checkout script on the client, verify `razorpay_order_id|razorpay_payment_id` HMAC-SHA256 with key secret, verify webhook signature on the raw body, refund API. Needs: business account + KYC for live mode, key id/secret and webhook secret per environment, webhook URL registered, GST/invoice handling, settlement reconciliation job. Run the same provider contract tests against test keys. Keep TEST MODE label whenever `PAYMENT_PROVIDER≠live`.
