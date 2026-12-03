# System design — LetsPlay
Implementation standards (layers, security, naming, performance, SEO, DB portability) are in `10-ARCHITECTURE-STANDARDS.md`. This file is the *why* and the flows.

## 1. Shape: modular monolith, one deployable
```
Browser (React SPA: public "/" + admin "/admin", mobile-first)
   │ HTTPS
Express server ── static SPA + SEO head injection + sitemap/robots ── /api/v1/*
   │ modules (route→controller→service→repository)
   │ interfaces: Cache · Mailer(SMTP) · PaymentProvider · Clock · JobRunner
Prisma ──► PostgreSQL | MySQL | SQLite   (truth + invariants)
```
One URL, one deploy, shared TypeScript types, no inter-service failure modes. Stateless instances → N copies behind a load balancer need no code change.

## 2. Invariants and where they are enforced
| Invariant | Enforcement (portable across engines) |
|---|---|
| No two active bookings share a slot unit | `UNIQUE(resource_id, slot_start)` on `booking_slots`; `P2002` → 409 `SLOT_TAKEN` |
| Hold cannot be confirmed at or after expiry | conditional update `status = held AND hold_expires_at > now` (affected rows = 0 ⇒ lost) |
| Confirmed and reserved team places ≤ `max_teams_count` | atomic `registered_count < max` conditional increment |
| One order settles one booking or registration at most once | unique `provider_order_id`, unique `payment_events.event_id`, forward-only status |
| Published schedule has zero hard violations | `validateSchedule()` gate inside publish txn; matches also create booking+slot rows so the unique key backs it up |
| Users act only on their own data | permission guard + ownership check + authz-matrix tests |
| Organizer cannot exceed limits | Atomic conditional quota reservation inside the creating transaction |
| Refresh token reuse is detected | hashed tokens + `family_id` revocation |

`registered_count` equals confirmed registrations plus pending registrations that still reserve capacity. Creating a pending registration increments the counter conditionally while registration is open, in the same transaction as the insert. Add `registrations.expires_at`. Expiry or an allowed withdrawal releases capacity exactly once in the same transaction. Confirmation keeps the existing reservation. Test last-spot contention and the expiry-versus-confirmation race.

A hold is confirmable while `now < hold_expires_at`. At or after the deadline, atomically transition `held → expired` and delete its slot rows. Each payment order belongs to exactly one booking or registration. Signature-verified settlement conditionally transitions the payable in the same transaction as the payment update. An otherwise valid payment for an expired payable records one durable test-refund request. Retry the refund outside that transaction with the same idempotency key. Test exact-deadline settlement, reordered delivery, and refund retry.

Publish requires zero hard violations. Soft violations are returned as warnings. Repair produces a draft diff. Republishing validates the revised schedule and atomically replaces reservations for changed matches while retaining completed and pinned matches. A slot conflict rolls back the entire replacement and preserves the last published schedule.

## 3. Core flows
**Booking:** `GET slots` (computed grid, cached ≤3 s) → `POST bookings/hold` (txn: expire stale holds on that resource and delete their slot rows, insert booking + slot rows; P2002 ⇒ 409 + 3 alternatives) → `POST payments/order` → TEST MODE checkout → `verify` / webhook (txn: payment `paid` + booking `confirmed`) → ticket + email (outbox).
**Guest → signup:** slot choice stays client-side; auth happens at "Confirm"; after login the hold is created and the user lands on payment.
**Organizer:** apply → admin approves → limits set → creates venue (needs admin approval) / tournaments → registration → generate → review → publish → results → achievements. Disruption → repair → diff → publish.
**Auth:** login sets `lp_at` (JWT 15 min) + `lp_rt` (refresh, rotating) + `lp_csrf`; client wrapper retries once after silent refresh on 401.

## 4. State machines (illegal transitions throw `INVALID_STATE`; each edge has a test)
- Booking: `held → confirmed | expired | cancelled`; `confirmed → cancelled`.
- Payment: `created → paid | failed`; `paid → refunded`.
- Registration: `pending_payment → confirmed | expired | withdrawn`.
- Tournament: `draft → registration_open → scheduled → live → completed | cancelled`.
- Match: `scheduled → live → completed | cancelled`; `is_pinned` flag.
- Organizer application: `pending → approved | rejected`.
- Venue: `pending → approved ⇄ suspended`.

## 5. Failure modes
| Failure | Behaviour |
|---|---|
| Two users take same slot | second gets 409 + 3 nearest alternatives |
| Pay after hold expiry | payment recorded, booking stays expired, one durable test-refund request is retried outside the settlement transaction, clear message |
| Venue suspended during checkout | New payment orders fail. A verified capture after suspension expires the hold, releases its slots, and queues a test refund. |
| Webhook duplicates / reorders | idempotent by event id + monotonic status |
| SMTP down | mail stays in `email_outbox`, retried with backoff; request unaffected |
| DB cold start | one retry; UI skeleton; README notes warm-up |
| Restart mid-hold | holds live in DB; sweeper resumes |
| Stolen refresh token | reuse detected → family revoked → re-login |
| Scheduler infeasible | structured reasons shown; nothing published |
| Cache stale | at worst a 409 with alternatives; never a double booking |

## 6. Scale story
See `10-ARCHITECTURE-STANDARDS.md` §7. The saved local PostgreSQL EXPLAIN plans cover the slot grid and venue search. The PostgreSQL and SQLite races verify uniqueness under contention. The free-tier latency and concurrency targets remain unmeasured. ADR-0003 records the thresholds for revisiting caches and queues.

## 7. ADRs (pre-written as accepted in `docs/adr/`, Codex verifies and extends)
0001 modular monolith · 0002 portable slot-unit uniqueness · 0003 no Redis/queue yet · 0004 payment provider interface · 0005 pure scheduler + independent validator · 0006 JWT + rotating refresh + CSRF · 0007 Prisma behind repositories, provider switch · 0008 SEO via head injection + slugs · 0009 permission-based RBAC with organizer limits.
