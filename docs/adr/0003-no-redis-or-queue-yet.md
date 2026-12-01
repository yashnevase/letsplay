# ADR 0003: No Redis or message queue yet

- Status: accepted (foundation — Codex must verify against code before the first release and amend via a new ADR)
- Date: 2026-12-01
- Model/effort used to analyse: (fill when verified)

## Context
No measured need; adds ops surface and failure modes.

## Options considered
Redis cache + BullMQ now; in-memory cache + DB outbox.

## Decision
In-memory cache and DB-backed `email_outbox`/jobs behind `Cache`/`JobRunner` interfaces.

## Consequences
Fewer moving parts. Cache is per-instance (fine: advisory only). Revisit when read p95 > 300 ms after indexes+cache, >50 booking writes/s sustained, or email fan-out >1k/min.

## Verification
Load-test numbers recorded in `docs/evidence/`.
