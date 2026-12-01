---
name: system-design-review
description: Use when designing or reviewing architecture, schema, scaling, caching, failure handling; produces ADRs and a capacity/scalability note with measured numbers.
---

# System design (lifecycle stage: Plan / Design)

## Baseline (already decided — see docs/02-SYSTEM-DESIGN.md)
Modular monolith, stateless Node server behind one URL, the database (Prisma, engine-agnostic) as source of truth, SPA served as static files by the same server.

## Checklist for any design or review
1. **Invariants first.** List what must never be false (no overlapping confirmed bookings; no more confirmed teams than `max_teams`; money matches payments). Each invariant needs an enforcement point (DB constraint > transaction > app check) and a test.
2. **State machines.** Draw them (booking, payment, registration, tournament, match). Illegal transitions throw.
3. **Read vs write paths.** Reads (slot grid, listings) may be cached for seconds; writes never trust the cache.
4. **Failure modes.** What if: payment succeeds but the response is lost? the webhook arrives twice? the hold expires mid-payment? the DB cold-starts? Write the answer for each.
5. **Capacity.** State the target (e.g. 200 concurrent users, 20 writers racing one slot), the bottleneck (DB connections), and the lever (pool size, pooled DB endpoint, indexes). **Only claim numbers you measured** with `scripts/load-test.mjs`; record the run in `docs/evidence/`.
6. **Security surface.** Roles, ownership checks, rate limits, input limits.
7. **ADR** for each non-obvious choice: `docs/adr/NNNN-title.md` (context, options, decision, consequences).

## Anti-patterns to reject
Microservices, queues or Redis without a measured need; check-then-insert availability; storing prices as floats; local-time timestamps; business rules inside route handlers.
