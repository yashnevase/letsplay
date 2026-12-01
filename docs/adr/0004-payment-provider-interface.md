# ADR 0004: Payments behind a provider interface

- Status: accepted (foundation — Codex must verify against code before the first release and amend via a new ADR)
- Date: 2026-12-01
- Model/effort used to analyse: (fill when verified)

## Context
Real gateway must replace the demo without touching business code.

## Options considered
Hard-code Razorpay; hard-code mock; interface with adapters.

## Decision
`PaymentProvider { createOrder, verifySignature, verifyWebhook, refund }`; `MockProvider` ships; `RazorpayProvider` is the documented swap (needs key id/secret, webhook secret, checkout script, business KYC for live).

## Consequences
Swap is one adapter + env change. Mock must always show TEST MODE.

## Verification
Provider contract tests run against Mock; same suite runs against Razorpay test keys if added.
