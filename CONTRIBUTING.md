# Contributing (humans and agents)

## Folder map
`apps/server/src/modules/<feature>/` (routes · controller · service · repository · schema · tests) · `apps/server/src/{config,constants,lib,middleware,jobs,seo}` · `apps/web/src/{features,components/ui,layouts,routes,lib}` · `packages/shared` · `packages/scheduler` · `docs/` · `scripts/`.

## Conventions
- Layers: route → controller → service → repository → Prisma. Only repositories touch Prisma.
- Files ≤200 lines, one responsibility, `kebab-case.ts` (React components `PascalCase.tsx`).
- Shared constants, enums, error codes, permissions live in `packages/shared`; env only via `config/env.ts`.
- Comment the *why* (invariants, trade-offs); TSDoc on public functions; no commented-out code; no TODO without an issue link.
- Conventional Commits; trailer `Assisted-by: Codex (<model>, <effort>)` when Codex helped.

## Definition of done
`npm run typecheck && npm run lint && npm run check:unused && npm test && npm run build` green; new route has 401/403/404-other/400 tests; docs/ADR updated if behaviour or decisions changed; evidence entry logged.

## Run locally
`cp .env.example .env && docker compose up -d && npm install && npm run db:setup && npm run dev` (mail UI: http://localhost:8025).

## Adding a feature
Follow `.agents/skills/backend-architecture/SKILL.md`. Is it in `docs/11-ROADMAP.md`? If not, add it there first.
