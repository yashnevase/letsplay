---
name: test-engineering
description: Use to write, review or run tests: unit, integration with a real database, race test, load test, Playwright journeys; also to record test evidence.
---

# Test engineering

## Pyramid for LetsPlay
1. **Unit** (Vitest): scheduler (property tests), pricing, slot-grid generation, state machines, signature verification.
2. **Integration** (Vitest + supertest + real database (SQLite and PostgreSQL in CI), migrations applied; no DB mocks): booking, payments, registrations, authz matrix.
3. **Race test** (`npm run test:race`): N=20 parallel `POST /api/bookings/hold` for one slot => exactly 1 `201`, rest `409 SLOT_TAKEN`; DB has exactly 1 active row. Run 5 times.
4. **Load test** (`scripts/load-test.mjs`): ramp readers on the slot grid + a few writers; record p50/p95 latency, error rate, and DB connection count. Save output in `docs/evidence/load-test-<date>.txt`.
5. **E2E** (Playwright): guest browses slots -> picks slot -> signs up at checkout -> test payment success -> "Booked" page; a second journey: host creates tournament -> teams register -> schedule generated -> venue down -> repaired.

## Rules
- Tests assert **business invariants**, not just status codes.
- Each bug found gets a regression test first.
- Seed data via a `seed` script (deterministic) so demos and tests share fixtures.
- Flaky test = bug in the test or the code; never `retry` it away.
- Keep CI under ~6 min.

## Evidence
After each phase run the suite and save the summary (counts, duration) to the build log. Screenshots/trace from Playwright go to `docs/evidence/e2e/`.
