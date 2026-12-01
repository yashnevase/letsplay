# ADR 0007: Prisma ORM behind a repository layer; DB provider is config

- Status: accepted (foundation — Codex must verify against code before the first release and amend via a new ADR)
- Date: 2026-12-01
- Model/effort used to analyse: (fill when verified)

## Context
Late switch between SQLite/MySQL/PostgreSQL must be cheap.

## Options considered
Raw SQL migrations; Drizzle; Prisma.

## Decision
Prisma + repositories; no DB-specific features in app code; `db:switch` regenerates baseline pre-production; CI runs SQLite and PostgreSQL.

## Consequences
One schema file, typed queries, easy seed/migrate. Debt: Prisma migrations are engine-specific (regenerate baseline when switching before launch); no native enums.

## Verification
CI matrix; lint rule restricting runtime Prisma imports to repositories and the client bootstrap in `src/lib/prisma.ts`.
