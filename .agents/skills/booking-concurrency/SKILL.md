---
name: booking-concurrency
description: Use for anything involving slot availability, holds, booking creation/cancellation, or races. Enforces DB-level no-overlap through unique slot rows (portable across SQLite/MySQL/PostgreSQL) and expiring holds.
---

# Booking concurrency (see ADR-0002)

## Why
Check-then-insert lets two simultaneous requests both see a free slot and both insert. Let the database refuse the second one — in a way that works on every engine we may deploy on.

## Design
- Each resource has `slot_minutes`. A booking is a whole number of consecutive slot units.
- `bookings` holds the business record; `booking_slots` holds **one row per slot unit** with `UNIQUE(resource_id, slot_start)`. That unique key is the lock.
- Status: `held` → `confirmed` (payment verified) | `expired` | `cancelled`. Slot rows exist only while `held`/`confirmed`.

### Hold (single transaction, repository-level)
1. Compute slot starts for `[startsAt, endsAt)`; reject if not aligned to `slot_minutes`, outside opening hours, in the past, or inside a blackout.
2. Expire stale holds that occupy any of those slot starts: find bookings `status='held' AND hold_expires_at < now` having slot rows in range → set `expired`, **delete their slot rows**.
3. Create the booking (`held`, `hold_expires_at = now + HOLD_MINUTES`) and `createMany` its slot rows.
4. If Prisma throws `P2002` on `uq_booking_slots_resource_id_slot_start` → roll back, return `409 SLOT_TAKEN` plus up to 3 nearest free alternatives. Never leak constraint names.
- A multi-unit booking that collides on any unit fails entirely (transaction rollback).

### Confirm / cancel
- Confirm = `updateMany({ where:{ id, status:'held', holdExpiresAt:{ gte: now } }, data:{ status:'confirmed' }})`; `count===0` ⇒ hold lost (refund path in `mock-payments`).
- Cancel (until `CANCEL_CUTOFF_HOURS` before start): one conditional `updateMany` + delete slot rows in the same transaction.
- Sweeper job every 30 s: expire stale holds and delete their slot rows with conditional updates (safe on N instances).
- Idempotency: `Idempotency-Key` unique per user; replay returns the original booking.

## Rules
- Slot grid is a *view* computed from opening hours, `slot_minutes`, blackouts and existing slot rows; cached ≤3 s; never used for write decisions.
- Tournament matches create `bookings` (`kind='tournament_match'`) + slot rows, so the same constraint protects venue use.
- Optional hardening on PostgreSQL only: an exclusion constraint in `prisma/raw/` (never required by app code).

## Tests required
20-way race (1 winner) ×5 runs on SQLite **and** PostgreSQL; expired-hold re-booking; adjacent slots allowed; partial-overlap multi-unit fails entirely; cancel-then-rebook; idempotent replay; boundary at cancellation cutoff; sweeper concurrency.
