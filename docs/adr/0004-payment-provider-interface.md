# ADR 0004: Payments behind a provider interface

- Status: accepted
- Date: 2026-12-01
- Model/effort used to analyse: Codex lead and security reviewer (high)

## Context
Real gateway must replace the demo without touching business code.

## Options considered
Hard-code Razorpay; hard-code mock; interface with adapters.

## Decision
`PaymentProvider { createOrder, verifySignature, verifyWebhook, refund }`; `MockProvider` ships; `RazorpayProvider` is the documented swap (needs key id/secret, webhook secret, checkout script, business KYC for live).

## Consequences
Swap is one adapter + env change. Mock must always show TEST MODE.

## Verification
The MockProvider contract tests cover the HMAC of the saved order identifier and the provider payment identifier. Webhook authentication uses the raw request bytes and the configured webhook secret. Mock callback signing uses a purpose-derived key. Mock simulation submits the signed event to the same webhook handler in process.

Integration tests cover both delivery orderings, event replay, tampered amounts and signatures, outbox deduplication, and late or duplicate test refunds. The checkout journey is exercised in Chromium.
