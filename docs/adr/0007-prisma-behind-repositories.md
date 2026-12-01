# ADR 0007: Prisma ORM behind a repository layer; DB provider is config

- Status: accepted, with workflow details in [ADR 0011](0011-pre-launch-database-tools.md)
- Date: 2026-12-01
- Model/effort used to analyse: Codex architect (high) and lead

## Context
Late switch between SQLite/MySQL/PostgreSQL must be cheap.

## Options considered
Raw SQL migrations; Drizzle; Prisma.

## Decision
Use Prisma behind repositories and keep the schema portable. Before production, `db:switch` rewrites the active provider, regenerates the single baseline, and rebuilds the client. CI applies the PostgreSQL and SQLite baselines and runs the same integration tests.

## Consequences
One schema file, typed queries, easy seed/migrate. Debt: Prisma migrations are engine-specific (regenerate baseline when switching before launch); no native enums.

## Verification
Prisma 6.19.0 validated the schema and generated baseline SQL for PostgreSQL, SQLite, and MySQL. Verified migration deploy, repeated demo seeding, reset, and the same slot integration test on local PostgreSQL 18.1 and SQLite. The checkout keeps PostgreSQL active and an archived SQLite baseline for comparison in CI. MySQL has schema and SQL-generation coverage. Live MySQL verification remains deferred. Runtime Prisma import boundaries are checked by lint.
