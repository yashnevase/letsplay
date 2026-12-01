---
name: tournament-scheduler
description: Use for fixture generation, constraint validation, and schedule repair when a venue/team/slot changes. Builds the pure packages/scheduler library with property tests.
---

# Tournament scheduler (signature feature)

## Contract (packages/scheduler, pure TS)
```ts
generate(problem, opts): ScheduleResult   // { ok:true, schedule } | { ok:false, infeasible: Reason[] }
validateSchedule(problem, schedule): Violation[]   // independent of generate()
repair(problem, schedule, disruption): ScheduleResult & { moved: MatchMove[] }
```
`problem` = teams, formats (round-robin | single-elimination), resources with opening windows + blackout windows, match duration, min rest per team, per-team unavailability, "teams that cannot overlap", locked/pinned matches, completed matches.

## Hard constraints (never violated)
1. A resource hosts one match at a time (also vs. non-tournament bookings passed in as blackouts).
2. A team plays one match at a time; min rest between its matches.
3. Matches only inside resource opening windows and outside blackouts.
4. Team unavailability and "cannot overlap" pairs respected.
5. Completed and pinned matches never move.

## Soft goals (weighted penalties, tie-broken deterministically)
Even rest, balanced home/venue spread, minimal total time span, **minimal change** when repairing.

## Algorithm (3-day pragmatic version)
- Pairings: circle method (round-robin), standard bracket seeding (knockout).
- Assignment: order matches by difficulty (most-constrained first, MRV), backtracking over (resource, start) candidates with forward checks; seeded tie-break for determinism.
- Repair: freeze completed + pinned; unassign only matches broken by the disruption; re-assign them minimising lexicographic cost `(matches_moved, total_start_shift, resource_changes)`; widen the neighbourhood (unassign one more related match) if infeasible; if still infeasible return reasons.
- Infeasible report names the binding constraint ("Court 2 closed 18:00–22:00 leaves 3 slots for 5 required matches").
- Optional stretch: compare against an OR-Tools CP-SAT formulation as a baseline in tests (verify the package works in your Node version before depending on it; do not put it on the critical path).

## Server integration
Publish in one transaction: re-run `validateSchedule`, create `tournament_match` bookings (the unique `booking_slots` key is the last line of defence), write `audit_logs`. Reject publish if any violation.

## Property tests (fast-check or seeded loops)
- Every generated schedule has zero violations.
- Repair never changes completed/pinned matches and never produces violations.
- Repair moves ≤ generate-from-scratch changes on the demo scenario (assert and record the number).
- Determinism: same input + seed => identical output.
- Adversarial: impossible inputs return `ok:false` with reasons, never throw, never return invalid schedules.

## Demo scenario
16 teams, 3 courts, 45-min matches, 90-min rest. Two rounds complete. Court 2 goes down -> show "N matches moved, M teams affected, 0 violations".
