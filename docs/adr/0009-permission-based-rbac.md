# ADR 0009: Permission-based RBAC with scoped organizer limits

- Status: accepted (foundation — Codex must verify against code before the first release and amend via a new ADR)
- Date: 2026-12-01
- Model/effort used to analyse: (fill when verified)

## Context
Super admin, admin staff and limited organizers share one admin UI.

## Options considered
Role checks scattered in routes; permission map.

## Decision
Roles map to permissions in `packages/shared/permissions.ts`; services enforce own/any scope and `organizer_limits`.

## Consequences
Changing who-can-do-what is a one-file edit. Reserve organizer quota with a portable atomic conditional write to a per-organizer quota row in the same transaction as creation. Release usage in the transaction that removes an item from the counted state. Protected requests compare the JWT token version with the current user record and reject disabled users and stale versions. Role changes and suspensions increment the version transactionally.

## Verification
Authz matrix tests per route and role. Test concurrent creation at the last quota unit and use of an access token issued before a role change.
