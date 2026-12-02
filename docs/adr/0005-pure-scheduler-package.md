# ADR 0005: Pure scheduler with independent validator

- Status: accepted, implemented in [ADR 0013](0013-schedule-publication.md)
- Date: 2026-12-01
- Model/effort used to analyse: GPT-6, scheduler agent (xhigh)

## Context
Schedules must be provably valid and repairable.

## Options considered
Inline in services; pure package.

## Decision
`packages/scheduler` pure TS (`generate`, `validateSchedule`, `repair`), injected seed/time.

Publish requires zero hard violations. Soft violations are returned as warnings. Repair produces a draft diff. Republishing validates the revised schedule and atomically replaces reservations for changed matches while retaining completed and pinned matches. A slot conflict rolls back the entire replacement and preserves the last published schedule.

## Consequences
Easy property testing, no I/O. Debt: mapping to DB rows in the service.

## Verification
Property tests cover generation and repair. Publication tests reject hard violations, return soft warnings, and verify rollback on a reservation conflict.
