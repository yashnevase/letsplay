# ADR 0001: Modular monolith, one deployable

- Status: accepted (foundation — Codex must verify against code before the first release and amend via a new ADR)
- Date: 2026-12-01
- Model/effort used to analyse: (fill when verified)

## Context
One team, 3-day sprint, shared types, need for one live URL.

## Options considered
Microservices; serverless functions; monolith with modules.

## Decision
Monolith with feature modules and strict layers.

## Consequences
Fast to ship and debug, no network failure modes. Debt: extraction needs discipline. Revisit when a module needs independent scaling (measured).

## Verification
Layering lint rule; module import-boundary check in CI.
