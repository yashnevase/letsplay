# ADR 0002: Availability via unique slot rows, not Postgres exclusion constraint

- Status: accepted (foundation — Codex must verify against code before the first release and amend via a new ADR)
- Date: 2026-12-01
- Model/effort used to analyse: (fill when verified)

## Context
Double-booking must be impossible under concurrency AND the DB engine must be swappable (SQLite/MySQL/PostgreSQL).

## Options considered
(A) Postgres `EXCLUDE USING gist` — strongest, Postgres-only. (B) check-then-insert — racy. (C) one `booking_slots` row per slot unit with `UNIQUE(resource_id, slot_start)` — works on every engine.

## Decision
C. Bookings are whole multiples of the resource's `slot_minutes`; rows are removed when a booking expires or is cancelled, inside the same transaction. Postgres deployments may add (A) as extra hardening via `prisma/raw/`.

Every occupancy write validates that both endpoints align to the resource’s canonical slot grid and inserts all unit starts in `[starts_at, ends_at)`. Include player bookings, tournament matches, and organizer blocks in the same transaction and uniqueness rule. Represent v1 closure blocks with `blocked_by_host` bookings and defer standalone `resource_blackouts`.

## Consequences
Same guarantee everywhere; more rows (one per slot unit). Slot length changes require migration of future bookings. Revisit if variable-length bookings that are not slot multiples are needed.

## Verification
`npm run test:race` (20 parallel holds → 1 winner) green on SQLite and PostgreSQL in CI. Test off-grid rejection and a partial-overlap rollback.
