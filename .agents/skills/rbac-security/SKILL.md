---
name: rbac-security
description: Use for authentication (JWT + rotating refresh), CSRF, CORS, roles and permissions, ownership checks, input validation, rate limiting, secrets, and security review of any route.
---

# RBAC and security (see ADR-0006, ADR-0009, docs/10-ARCHITECTURE-STANDARDS.md §5–§6)

## Roles → permissions
`guest` (no account), `user`, `organizer`, `admin`, `super_admin`. Roles map to **permissions** in `packages/shared/permissions.ts`; routes use `requirePermission('x:y')`; services enforce `own` vs `any` scope. Guests browse freely; an account is needed only at checkout, hosting, or posting. Organizers are approved applicants with `organizer_limits`.

## Auth
- argon2id passwords; email verification; reset tokens hashed, single-use, short expiry; no account enumeration.
- Access JWT 15 min in httpOnly Secure SameSite=Lax cookie; refresh token opaque, hashed in DB, rotated on use, **family revoked on reuse**; cookie path `/api/v1/auth`. Nothing in localStorage.
- CSRF double-submit (`lp_csrf` cookie + `X-CSRF-Token`) + Origin check on unsafe methods; webhooks use HMAC instead.
- CORS allow-list from env; credentials on; never `*`.
- helmet + CSP; rate limits on login/signup/forgot/hold/public reads; lockout backoff; body size caps.
- Permission change → bump `users.token_version` so old JWTs stop working.

## Guards (every route, in this order)
1. `validate(schema)` — Zod parse of params, query, body; `.strict()`; cap lengths/list sizes.
2. `authenticate` → `requirePermission` → `csrfProtect` (unsafe methods).
3. Service-level **ownership**: compare `owner_id`/`user_id`; return **404** for others' private resources. Admin bypass explicit and audited.
4. Limits (`organizer_limits`) checked inside the creating transaction.

## Review checklist (security agent)
IDOR on bookings/registrations/tournaments/venues; mass assignment (client sets `status`, `amount`, `role`, `owner_id`); refresh reuse not detected; CSRF gaps; permissive CORS; unverified payment callbacks; webhook without raw-body HMAC; booking/registration races; verbose errors; secrets/tokens in logs; missing helmet; unbounded lists; organizer reaching admin or other organizers' data; email/user enumeration.

## Audit
`audit_logs` for: role changes, organizer decisions, limit changes, venue approval/suspension, tournament publish, schedule repair, refunds, CMS changes, settings changes.

## Tests required
Per route and per role: 401, 403, 404-other-user, 400. Plus: cookie flags, rotation + reuse detection, CSRF missing/invalid, CORS allow/deny, rate limit, limit-reached.
