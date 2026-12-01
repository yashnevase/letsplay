# ADR 0006: JWT access + rotating refresh tokens + CSRF double-submit

- Status: accepted (foundation — Codex must verify against code before the first release and amend via a new ADR)
- Date: 2026-12-01
- Model/effort used to analyse: (fill when verified)

## Context
Stateless instances, secure browser auth, industry-standard session handling.

## Options considered
Server sessions; JWT in localStorage; JWT+refresh in httpOnly cookies.

## Decision
15-min JWT and 30-day opaque refresh (hashed, rotated, family revocation) in httpOnly cookies; CSRF double-submit + Origin check; CORS allow-list.

## Consequences
No tokens reachable by JS; theft of a refresh token is detectable. Debt: CSRF plumbing in client. Revisit when adding third-party API clients (then bearer tokens for them).

## Verification
Auth tests: rotation, reuse detection, CSRF missing/invalid, cookie flags, CORS.
