---
name: backend-architecture
description: Use when creating or changing any server module, route, service, repository, config, constant, error, API response, migration, or naming. Keeps code industry-standard, layered and centralized so changes happen in one place.
---

# Backend architecture playbook
Source of truth: `docs/10-ARCHITECTURE-STANDARDS.md` and `docs/03-DATA-MODEL.md`. Read both before a new module.

## New module checklist (`apps/server/src/modules/<feature>/`)
1. `schema.ts` — Zod input/output (re-export shared ones from `packages/shared`).
2. `repository.ts` — only Prisma calls; plain objects out; no HTTP errors.
3. `service.ts` — business rules, transactions, permission scope, limits, audit, outbox emails.
4. `controller.ts` — parse → service → `sendSuccess`.
5. `routes.ts` — `validate → authenticate → requirePermission → csrfProtect → controller`; mounted in one place (`modules/index.ts`).
6. Tests: unit for service rules, integration for routes (401/403/404-other/400), repository query-count test on hot paths.
7. If it adds a permission, error code, enum, or env var: add it to the single central file and `.env.example`.
8. Migration + seed update; ADR if a dependency or architectural rule changes.

## Do / don't
- Do read config only via `config/env.ts`; constants from `constants/`; shared enums from `packages/shared`.
- Do keep DB-engine specifics out of app code (ADR-0007). Do comment *why*.
- Don't `res.json` directly, don't import Prisma outside repositories, don't call another module's repository, don't write magic strings/numbers, don't add cross-cutting logic in controllers.

## "One-point change" map
Switch DB → `DATABASE_PROVIDER` + `npm run db:switch`. Change who can do what → `packages/shared/permissions.ts`. Change a message/code → `packages/shared/errors.ts`. Change a limit/TTL → `constants/` or `site_settings`. Swap payment/email/cache → adapter in `lib/` + env. Change home layout → `home_sections` rows (super admin UI).
