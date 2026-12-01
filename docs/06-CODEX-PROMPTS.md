# Copy-paste Codex prompts (one per phase)

Rules for using them: start a **fresh Codex session per phase**, set the effort shown, and finish by running the evidence logger. Edit the bracketed parts. See `docs/12-OPERATING-GUIDE.md` for the full routine.

### Standard wrapper — paste this BEFORE every phase prompt below
```
Scope: only what this prompt asks; v1 scope is docs/01-PRD.md. Do not build anything listed in docs/11-ROADMAP.md.
Before coding: read AGENTS.md + the folder AGENTS.md + the docs this prompt names, then write a short plan (files to touch, tests to add). Wait for my "go" only if the plan touches >10 files or adds a dependency.
Do not invent APIs, library options, or file paths: check package.json / installed docs / existing code first; if unsure, say so and ask.
Keep files small and single-purpose; no dead code, no TODOs without an issue, no unrelated refactors or cosmetic edits.
Finish only when: typecheck, lint, unused-code check, tests, build pass; then run evidence:log and commit with the Assisted-by trailer. Report what you did NOT do.
```

## 0 · Orientation (low)
```
Read AGENTS.md (and the folder AGENTS.md files), docs/01-PRD.md, docs/02-SYSTEM-DESIGN.md, docs/03-DATA-MODEL.md, docs/10-ARCHITECTURE-STANDARDS.md and the ADRs in docs/adr/. Summarise the architecture, invariants and the first three tasks. Do not write code. List contradictions or gaps you find between the docs and propose exact doc fixes.
```

## 1 · Foundation scaffold (medium) — skill backend-architecture
```
Scaffold the monorepo exactly per docs/10-ARCHITECTURE-STANDARDS.md §2: npm workspaces, apps/web (React+Vite+TS+Tailwind+React Router+TanStack Query), apps/server (Express+TS) with config/env.ts (Zod, fail fast), constants, lib/{logger,prisma,cache,ids,slug}, middleware/{requestId,validate,errorHandler,notFound,rateLimit}, the AppError + response envelope (sendSuccess/sendError) with codes from packages/shared, /healthz and /readyz, app.ts vs server.ts split with graceful shutdown, SPA served from apps/server/public with SPA fallback. Add ESLint with no-restricted-imports enforcing the layer rules using this policy: Within server runtime code, `src/lib/prisma.ts` may import Prisma to initialize the client. Repositories may import Prisma for persistence. Services define transaction scope through `unitOfWork()` and receive transaction-bound repositories. Prisma types stay inside the persistence layer. Prisma CLI and seed scripts are outside the runtime lint boundary. Add npm scripts exactly as in AGENTS.md (db:setup, db:reset, db:switch can be stubs now). Add docker-compose.yml for Postgres and Mailpit (SMTP sink). Implement logging per standards §5b: pino JSON to stdout, `npm run dev` also tees to gitignored `logs/dev.log` (rotated), X-Request-Id on every response, and POST /api/v1/client-errors with a web error boundary + window.onerror reporter. Add `npm run db:studio` and Playwright config keeping trace/screenshot/video on failure. Make `npm run typecheck && npm run lint && npm test && npm run build` pass with one example module (modules/health) that demonstrates route→controller→service→repository and has a test. Use existing scripts/evidence-log.mjs and .github/workflows/ci.yml. Small commits.
```

## 2 · Database + seed + provider switch (high) — architect agent
```
Use the architect agent. Implement only v1 entities from `03-DATA-MODEL.md` as apps/server/prisma/schema.prisma with every naming convention (@@map, @map, indexes, uniques) and no engine-specific features. Run `prisma validate`, create the baseline migration on PostgreSQL and on SQLite, fix errors. Implement prisma/seed.ts (idempotent upserts, refuses NODE_ENV=production) with the dataset in the data-model doc, and `npm run db:setup` / `db:reset` / `db:switch -- <provider>` (rewrites provider, regenerates baseline, prints next steps). Write integration tests: (1) two bookings for the same resource+slot_start violate uq_booking_slots_resource_id_slot_start while adjacent slots succeed; (2) the same test passes on SQLite and PostgreSQL. Update ADR-0002 and ADR-0007 with what you verified.
```

## 3 · Auth, sessions, RBAC (high) — skill rbac-security, then security agent
```
Implement modules/auth, users, organizers per docs/10-ARCHITECTURE-STANDARDS.md §5–§6 and docs/04-API-SPEC.md: signup/login/logout/refresh/verify-email/forgot/reset/change-password, argon2id, JWT access cookie, rotating hashed refresh tokens with family revocation, CSRF double-submit + Origin check, CORS allow-list, helmet CSP, rate limits, lockout backoff. Implement permission map in packages/shared/permissions.ts, middleware authenticate/requirePermission/csrfProtect, ownership helpers (404 for others' private data), organizer application + approval + organizer_limits with LIMIT_REACHED. Mailer interface (nodemailer SMTP, Mailpit in dev) with email_outbox + job; templates: verify, reset, organizer decision. Tests: rotation, reuse detection, CSRF missing/invalid, cookie flags, CORS, rate limit, and the applicable access and validation outcomes for each route so far. Then run the security agent read-only and fix high findings.
```

## 4 · Catalog + guest browse + SEO (medium) — skills backend-architecture, ui-design-system
```
Implement cities, sports (read-only, seeded), venues, resources, slots (computed grid, cached 3 s via the Cache interface), public listing endpoints with cursor pagination, ETag/Cache-Control, stable, immutable public slugs. Implement src/seo: head injection (title, description, canonical, OG, JSON-LD) for public routes, sitemap index, robots.txt, noindex for /admin /account /checkout. Add repository tests asserting query counts on the hot paths and save EXPLAIN output for slot-grid and venue search to docs/evidence/.
```

## 5 · Booking core (xhigh) — skill booking-concurrency
```
Implement bookingService per the booking-concurrency skill and ADR-0002: hold (one txn: expire stale holds on that resource and delete their slot rows, create booking + one booking_slots row per slot unit, map Prisma P2002 to 409 SLOT_TAKEN with up to 3 alternatives), confirm (conditional update), cancel (cutoff, delete slot rows), hold sweeper job (safe on multiple instances), Idempotency-Key. Adapt scripts/race-test.mjs (cookies + CSRF) into `npm run test:race`: 20 parallel holds on one slot → exactly one 201 and nineteen 409, one active booking row and the right number of slot rows; repeat 5 times; run it on SQLite and PostgreSQL. Also: expired hold re-bookable, adjacent slots both succeed, multi-unit booking overlapping partially fails entirely, idempotent replay returns the same booking.
```

## 6 · Payments (high) — skill mock-payments, then security agent
```
Implement PaymentProvider (createOrder, verifySignature, verifyWebhook, refund), MockProvider, order/verify/webhook/simulate endpoints and the TEST MODE checkout page. HMAC of orderId|paymentId with timing-safe compare using order data from our DB; webhook uses raw body + event-id dedupe; confirmation in one transaction; pay-after-expiry auto test refund; booking confirmation email via outbox. Tests: valid/invalid/tampered signature, replayed webhook, webhook-before-verify and verify-before-webhook, amount tampering, simulate endpoint 404 when provider≠mock. Then security agent review → docs/evidence/review-findings.md.
```

## 7 · Scheduler (xhigh) — scheduler agent
```
Use the scheduler agent and tournament-scheduler skill. In packages/scheduler implement generate (round-robin first, knockout second), validateSchedule (written independently), repair (freeze completed/pinned, minimise moves, return infeasibility reasons). Deterministic with injected seed. Property tests: generated schedules validate; repair never moves completed/pinned; same input ⇒ same output; impossible inputs return ok:false with reasons. Publish requires zero hard violations. Soft violations are returned as warnings. Repair produces a draft diff. Republishing validates the revised schedule and atomically replaces reservations for changed matches while retaining completed and pinned matches. A slot conflict rolls back the entire replacement and preserves the last published schedule. Demo script: 16 teams / 3 courts / 45 min / 90 min rest, complete 2 rounds, close Court 2, repair; print matches moved, teams affected, violations (must be 0) to docs/evidence/scheduler-demo.txt.
```

## 8 · Tournaments, registrations, organizer console API (medium)
```
Wire the scheduler: generate (draft only), publish in one transaction with tournament_match bookings, slot rows, and audit log, and expose a repair endpoint returning a diff. Publish requires zero hard violations. Soft violations are returned as warnings. Repair produces a draft diff. Republishing validates the revised schedule and atomically replaces reservations for changed matches while retaining completed and pinned matches. A slot conflict rolls back the entire replacement and preserves the last published schedule. Registration with atomic capacity increment and entry-fee payment through the payments flow; expired pending registrations release capacity (sweeper). Organizer limits enforced on create. Add owner walk-in blocking (POST /manage/resources/:id/blocks) through the same booking service, with a race test against a player hold. Result entry completes the tournament and awards achievements idempotently. Tests: 10 teams racing for the last spot, publish rejection on violations, achievements idempotency, organizer cannot touch another organizer's tournament (404), limit reached (409).
```

## 9 · Community + admin + CMS (medium) — skill community-features
```
Implement LFG (overfill-safe accept), profiles/achievements, announcements (global/venue/tournament, pinned), and admin endpoints: overview, organizer applications, limits, venue approval/suspension, users/roles, banners, audit log. GET /home returns the fixed v1 rails from cached repository queries. Do NOT build deferred v1.1 items (see docs/11-ROADMAP.md). Every privileged action writes audit_logs.
```

## 10 · UI build (medium) — skill ui-design-system + frontend-design
```
Build the web app per docs/07-UI-UX-GUIDE.md. Order: design tokens → components/ui (incl. BottomTabBar, TopNav, AdminTopBar, BottomSheet/Modal, Rail, Carousel, SlotCell) → lib/api.ts (CSRF, silent refresh) → layouts (Public, Admin) → home (fixed rails) → explore → venue+slot page → checkout → ticket → tournaments → find players → account → admin console (permission-gated menu, KPI dashboard, tables→cards on phone) → organizer apply flow. Every screen: loading, empty, error. Mobile first. After each screen, a Playwright screenshot (mobile 390 and desktop 1440) into docs/evidence/screens/.
```

## 11 · QA attack (medium) — qa agent
```
Use the qa agent. Try to break the app: failing tests first for any bug. Cover authz matrix per role (user/organizer/admin/super_admin), token rotation/reuse, CSRF, payment replays, booking races, capacity race, scheduler properties, and the Playwright journeys in the test plan. Output a table: test, what it proves, result. Do not edit production code.
```

## 12 · Review (high) — security + architect agents
```
Security agent: full read-only review of auth, RBAC, payments, booking, tournaments, admin, CORS/CSRF/headers. Architect agent: check layer rules, naming conventions and scalability claims against the code. Write docs/evidence/review-findings.md (severity, file:line, fix). Fix every high and medium finding with a regression test, separate commits.
```

## 13 · Performance pass (medium)
```
Run scripts/load-test.mjs against [URL]/api/v1/resources/:id/slots and /api/v1/home. Record p50/p95/p99, error rate, DB connections in docs/evidence/load-test-[date].txt. Find the top bottleneck (EXPLAIN, N+1, cache TTL, pool), fix it, re-run, record before/after. Run Lighthouse on home and a venue page and save scores.
```

## 14 · Release (high) — release-engineering
```
Prepare v1.0.0: production build, /healthz, deploy workflow on tag, smoke script. Deploy runs `prisma migrate deploy`. Production reference data uses a separate idempotent command limited to cities and sports. Demo users, credentials, and sample transactions are seeded only outside production. Demonstrate `db:switch` SQLite→PostgreSQL once and record it. Write docs/evidence/release.md (tag, URL, CI run, test counts, load summary). README gets a no-sign-up live link and cold-start note.
```

## 15 · Evidence assembly (medium) — evidence agent
```
Use the evidence agent. Rebuild model-routing.md and lifecycle-map.md from build-log.md and git trailers. List missing items under "Gaps". Write codex-usage.md with one traceable example each for: AGENTS.md (root + nested), skills, subagents, rules, MCP, GitHub Actions. Cross-check every submission form field against the repo and report mismatches.
```

## Change prompts (after v1 — "follow the river")
Keep each change small and architectural-rule-aware, e.g.: "Add coupon codes. Follow backend-architecture: new module `coupons` (route/controller/service/repository/schema), permission `coupon:manage` in packages/shared/permissions.ts, migration, seed row, tests incl. authz matrix, evidence entry."
