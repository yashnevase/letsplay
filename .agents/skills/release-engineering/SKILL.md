---
name: release-engineering
description: Use for CI/CD, environments, one-host deployment, migrations on deploy, health checks, rollback, and release tagging.
---

# Release engineering (lifecycle: Release / Automate)

## Topology (one place)
`npm run build` builds the web app into `apps/server/public`. The Node server serves `/` (SPA with history fallback) and `/api/*`. One web service + one managed PostgreSQL (e.g. Neon). Run `npm run db:setup` on deploy. Free web tiers may sleep when idle: add a `/healthz` endpoint, mention the cold start in the README, and warm it before the demo.

## Environments & config
`.env.example` lists every variable: `DATABASE_PROVIDER`, `DATABASE_URL`, `JWT_ACCESS_SECRET`, `COOKIE_DOMAIN`, `CORS_ORIGINS`, `SMTP_*`, `APP_BASE_URL`, `PAYMENT_PROVIDER`, `PAYMENT_WEBHOOK_SECRET`, `HOLD_MINUTES`, `CANCEL_CUTOFF_HOURS`, `NODE_ENV`, `PORT`. Prod secrets live in the host's secret store. Use Neon's **pooled** connection string for the app and keep the pool small.

## CI (GitHub Actions, from day 1)
On every PR/push: install, lint, typecheck, unit+integration (Postgres service), build, upload coverage and Playwright traces. On tag `v*`: build, run migrations, deploy, smoke-test `/healthz` and one API call, create a GitHub Release with notes generated from commits.

## Migrations
Plain SQL files, ordered, applied by `npm run migrate` at deploy start; every migration is forward-only and idempotent where possible. Back up (Neon branch/point-in-time) before releasing schema changes.

## Release checklist
CI green on main; tag; deployed URL answers `/healthz`; seeded demo data present; demo accounts documented (guest flow needs none); admin account created via env-driven seed; README live link works without sign-up; rollback = redeploy previous tag.

## Automate stage ideas that are cheap and visible
Scheduled CI job running the race test nightly; PR template with evidence checkbox; a workflow that fails if `docs/evidence/build-log.md` was not touched in a PR labelled `feature`.

## DB switch procedure (pre-production only)
`npm run db:switch -- postgresql|mysql|sqlite` → rewrites `provider`, clears and regenerates the baseline migration, runs `prisma generate`, and prints the new `DATABASE_URL` format. Then `db:setup`, `npm test`, `npm run test:race`. CI proves SQLite + PostgreSQL. After launch, never regenerate the baseline: add forward-only migrations.

## Free, light deployment (verify current free-tier limits before relying on them)
One Node web service (Render/Railway/Fly-style) + one free managed PostgreSQL (Neon/Supabase-style, use the pooled URL). Free SMTP tier (Brevo/Resend) or Gmail app password for real email; Mailpit locally. Images are repo-committed seed files under `apps/server/public/images` in v1. Never rely on SQLite or local disk in production on free hosts. Warm the service before judging.
