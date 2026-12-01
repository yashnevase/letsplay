# ADR 0002: Availability via unique slot rows, not Postgres exclusion constraint

- Status: accepted
- Date: 2026-12-01
- Model/effort used to analyse: Codex architect (high) and lead

## Context
Double-booking must be impossible under concurrency AND the DB engine must be swappable (SQLite/MySQL/PostgreSQL).

## Options considered
(A) Postgres `EXCLUDE USING gist` — strongest, Postgres-only. (B) check-then-insert — racy. (C) one `booking_slots` row per slot unit with `UNIQUE(resource_id, slot_start)` — works on every engine.

## Decision
C. Bookings are whole multiples of the resource's `slot_minutes`; rows are removed when a booking expires or is cancelled, inside the same transaction. Postgres deployments may add (A) as extra hardening via `prisma/raw/`.

Every occupancy write validates that both endpoints align to the resource’s canonical slot grid and inserts all unit starts in `[starts_at, ends_at)`. Include player bookings, tournament matches, and organizer blocks in the same transaction and uniqueness rule. Represent v1 closure blocks with `blocked_by_host` bookings and defer standalone `resource_blackouts`.

## Consequences
Both verified providers enforce the same unique slot key. Each booking occupies one row per slot unit. A composite foreign key from the slot to the booking also enforces resource consistency. Slot length changes require migration of future bookings. Revisit if variable-length bookings that are not slot multiples are needed.

## Verification
The PostgreSQL and SQLite baselines both create `uq_booking_slots_resource_id_slot_start`. On local PostgreSQL 18.1 and SQLite, the same test in `apps/server/src/modules/bookings/slots.test.ts` confirmed that a second booking at the same resource and time returns Prisma `P2002` for `(resource_id, slot_start)`, that the failed booking write rolls back, and that an adjacent slot succeeds. CI applies each baseline and runs this test. The authenticated HTTP race then produced one winner and nineteen `SLOT_TAKEN` responses in each of five rounds per provider. Each round left one active booking and one slot row. See [booking race evidence](../evidence/booking-race.md) for measured results and the lifecycle checks.
