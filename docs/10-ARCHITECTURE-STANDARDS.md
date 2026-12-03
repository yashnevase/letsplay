# Architecture standards — the foundation (change only via ADR)

Goal: a stable base so every later change is a small, local edit. Codex follows this document literally.

## 1. Shape
Modular monolith, one deployable. One Node server serves the API (`/api/v1/*`), the built SPA (public site at `/`, admin console at `/admin/*`), and SEO files (`/sitemap.xml`, `/robots.txt`). Stateless instances; all shared state is in the database. Cache, rate-limit store, mailer, payments and job runner sit behind interfaces so Redis / queues / real providers are drop-in later.

## 2. Repo layout
```
apps/
  web/                         React SPA (public + admin in one build, admin lazy-loaded)
    src/{app,routes,layouts,features/<feature>,components/ui,hooks,lib,styles}
  server/
    prisma/                    schema.prisma, migrations/, seed.ts
    src/
      config/env.ts            ONLY place that reads process.env (Zod, fail fast)
      constants/               http status, error codes, limits, cache TTLs, cookie names
      lib/                     prisma.ts, logger.ts, cache.ts, mailer/, payments/, tokens.ts, slug.ts, ids.ts
      middleware/              requestId, authenticate, requirePermission, csrfProtect, validate, rateLimit, errorHandler, notFound
      modules/<feature>/       routes.ts controller.ts service.ts repository.ts schema.ts *.test.ts
      jobs/                    holdSweeper, emailOutbox, (all idempotent, multi-instance safe)
      seo/                     head injection, sitemap, robots, JSON-LD builders
      app.ts                   builds Express app (no listen) — tests import this
      server.ts                listen + graceful shutdown
packages/shared/               Zod schemas, enums, permissions map, error codes, API envelope types
packages/scheduler/            pure generate / validate / repair
```
Modules: `auth, users, organizers, cities, sports, venues, resources, slots, bookings, payments, tournaments, registrations, matches, lfg, community (announcements/banners), admin, audit`.

Deferred to v1.1: home sections, favorites, reviews, notifications, and site settings.

## 3. Layer rules (enforced by lint `no-restricted-imports` + review)
`route` (wiring only) → `controller` (parse req, call service, `sendSuccess`) → `service` (business rules, transactions, permission/ownership decisions) → `repository` (only Prisma calls, returns plain objects). Services never see `req`/`res`. Repositories never throw HTTP errors. Cross-module calls go service→service, never into another module's repository.

Within server runtime code, `src/lib/prisma.ts` may import Prisma to initialize the client. Repositories may import Prisma for persistence. Services define transaction scope through `unitOfWork()` and receive transaction-bound repositories. Prisma types stay inside the persistence layer. Prisma CLI and seed scripts are outside the runtime lint boundary.

## 4. Conventions
- **API envelope:** success `{ success:true, data, meta? }`; failure `{ success:false, error:{ code, message, details?, requestId } }`. Lists: `meta:{ nextCursor, hasMore, total? }`. Version prefix `/api/v1`.
- **Errors:** `AppError(code, status, message, details?)`. Codes live once in `packages/shared/errors.ts` (`VALIDATION`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `SLOT_TAKEN`, `HOLD_EXPIRED`, `CAPACITY_FULL`, `INVALID_STATE`, `RATE_LIMITED`, `CSRF_INVALID`, `TOKEN_REUSED`, `SCHEDULE_INVALID`, `SCHEDULE_INFEASIBLE`, `LIMIT_REACHED`, `PAYMENT_FAILED`, `INTERNAL`). Unknown errors → 500 `INTERNAL`, no stack/DB detail to clients.
- **Ids:** internal `id` = ULID string (sortable, URL-safe, non-guessable, portable across DBs). Public SEO URLs use **slugs**; private/admin URLs use ULIDs. Never expose auto-increment ints.
- **Pagination:** cursor-based (`?cursor=&limit=`, max 50). Never unbounded lists.
- **Validation:** Zod schemas in `packages/shared` shared by web forms and server; `.strict()` on bodies.
- **Logging:** pino JSON, `requestId` on every line, redact `authorization`, cookies, `password`, tokens.
- **Config:** every knob is an env var validated in `env.ts` and listed in `.env.example`.
- **Comments:** header comment per module (purpose, invariants, why); TSDoc on public functions; explain trade-offs, not syntax.
- **Naming:** files `kebab-case.ts` (React components `PascalCase.tsx`); DB rules in `docs/03-DATA-MODEL.md`.

## 5. Security baseline (all required)
| Concern | Standard |
|---|---|
| Passwords | argon2id (fallback bcrypt cost ≥12); min length 10; breached/common-password check list small local file |
| Access token | JWT HS256 (secret from env, `kid` ready for rotation), 15 min, claims `sub, role, perms version`; sent in httpOnly `Secure` `SameSite=Lax` cookie `lp_at` |
| Refresh token | 256-bit random opaque, **stored hashed** (SHA-256) in `refresh_tokens` with `family_id`; 30 days; httpOnly cookie `lp_rt`, `Path=/api/v1/auth`; **rotation on every use**; reuse of an old token revokes the whole family (`TOKEN_REUSED`) |
| CSRF | double-submit: non-httpOnly `lp_csrf` cookie echoed in `X-CSRF-Token` on POST/PUT/PATCH/DELETE; plus `Origin`/`Sec-Fetch-Site` check. Webhooks exempt (HMAC-verified) |
| CORS | allow-list from `CORS_ORIGINS` (empty = same-origin only), `credentials:true`, explicit methods/headers, never `*` with credentials |
| Headers | helmet with CSP (self + needed image hosts), HSTS in prod, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` |
| Abuse | rate limits: auth 5/min/IP+email, hold 10/min/user, public reads 120/min/IP; login lockout backoff; body size cap 100 kB (webhook raw body separate) |
| Authorization | permission-based RBAC (see §6) + ownership checks; other users' private resources → 404 |
| Email flows | verify-email and reset-password tokens: random, hashed at rest, single-use, short expiry; responses never reveal whether an email exists |
| Data | parameterised queries only (Prisma); soft delete for users/venues; audit log for privileged actions; PII not logged |
| Uploads | no raw uploads in v1: images are URLs from an allow-listed host or seeded; if added, signed uploads + MIME sniffing + size caps (ADR first) |

## 5b. Logging
- **Application logs** go to **stdout as structured JSON** (pino): `level, time, requestId, userId?, route, status, durationMs, msg`. Hosting platforms capture stdout; files on free hosts are ephemeral, so no log files in production. Dev uses `pino-pretty`.
- Levels: `error` (needs action), `warn` (degraded/retry), `info` (request summary, job runs, business milestones), `debug` (off in prod).
- **Never log** passwords, tokens, cookies, card-like data, full emails in error paths where avoidable.
- **Business history** (who did what) is `audit_logs` in the DB, not the log stream.
- **Dev log file for Codex:** `npm run dev` pipes server output to `logs/dev.log` (gitignored, rotated at ~5 MB) as well as the console, so agents can read and `jq`-filter it. Production stays stdout-only.
- **Browser errors become server logs:** the web app's error boundary, `window.onerror` and failed-API wrapper send a sanitized report (message, stack, route, requestId, user agent; no tokens/PII) to `POST /api/v1/client-errors` (rate limited, size capped). The server logs it with `"source":"client"`. This makes problems the human eye cannot see (silent failures, console errors, failed requests) readable by Codex.
- **Request id round trip:** server returns `X-Request-Id`; the web client attaches it to error reports and shows a short "reference" code on error screens, so one id links UI, API and logs.
- **E2E artifacts:** Playwright keeps trace, screenshot, video and console/network failure logs on failure in `test-results/` (CI uploads them).
- Errors: log once at the error-handler boundary with stack; clients get the envelope only. Optional: Sentry free tier via one adapter.

## 5c. Clean-code guardrails (tooling enforces, not goodwill)
`knip` (unused files/exports/deps → CI fails) · ESLint: `max-lines` 200/file, `complexity` ≤10, import-boundary rules, no `console.log` · Prettier + `lint-staged` pre-commit · TypeScript `strict` + `noUncheckedIndexedAccess` · service-layer coverage threshold (≥80%) · no TODO without an issue link · `CONTRIBUTING.md` defines folder map and the definition of done. Scripts: `npm run check:unused`, `npm run format`.

## 6. RBAC with scoped organizers
Roles: `user`, `organizer`, `admin`, `super_admin`. Authorization is by **permission** (`venue:create`, `tournament:create`, `tournament:manage:own`, `tournament:manage:any`, `booking:view:any`, `user:manage`, `cms:manage`, `settings:manage`, `audit:view`, …) mapped from role in `packages/shared/permissions.ts` — one file to change who can do what. Routes call `requirePermission('tournament:create')`; services additionally enforce **scope** (`own` vs `any`) by comparing `owner_id`.
- **Organizer path:** any verified user applies (`POST /organizers/apply`); `super_admin` or `admin` approves/rejects with a note; approval sets role `organizer` and creates `organizer_limits` (default: 2 venues, 3 active tournaments, 64 teams per tournament). Exceeding a limit → 409 `LIMIT_REACHED`. Organizers see `/admin` with a reduced menu (their venues, tournaments, registrations, bookings for own venues). Admins can raise limits or suspend.
- **Super admin** manages site content (banners, announcements), roles and limits (v1.1: home sections, settings, coupons); only super admin can create admins.
- Frontend hides what the user cannot do, but the server is the authority.

Reserve organizer quota with a portable atomic conditional write to a per-organizer quota row in the same transaction as creation. Release usage in the transaction that removes an item from the counted state. Protected requests compare the JWT token version with the current user record and reject disabled users and stale versions. Role changes and suspensions increment the version transactionally. Test concurrent creation at the last quota unit and use of an access token issued before a role change.

## 7. Performance and scale techniques (claim only what you measure)
1. **Indexes** for every list/filter path (see data model); `EXPLAIN` the slot-grid and venue-search queries and save output in evidence.
2. **Bounded reads.** Home uses fixed, bounded rails. Public and admin listings use cursor pagination where specified. List virtualisation remains a performance target.
3. **Cache interface** (`lib/cache.ts`, with `get`, `set`, `del`, and `wrap`). The in-memory LRU coalesces concurrent misses for the same key within each process. Cache is advisory. Home rails use a 30 s TTL and the slot grid uses 3 s. Venue catalog responses use HTTP caching.
4. **HTTP caching.** Public catalog responses use ETags and a short freshness window. The slot grid requires HTTP revalidation on every request so clients cannot extend its 3 s server TTL. Compression and one-year immutable asset caching remain deployment targets.
5. **Single-query reads:** slot grid = one query per resource/day; venue cards use selected columns + counts, no N+1 (repository tests assert query counts on hot paths).
6. **Slot uniqueness and moderation.** The unique `(resource_id, slot_start)` key enforces occupancy. New holds, booking payments and tournament publication also coordinate with moderation at the venue row. Writes for distinct slots at the same venue can therefore wait on that shared row.
7. **Connection budget.** `DB_POOL_MAX` defaults to 10 per Prisma client on PostgreSQL and MySQL. An explicit `connection_limit` on `DATABASE_URL` takes precedence. Configure statement timeouts at the database or pooler when deploying. Payment and SMTP network calls stay outside database transactions.
8. **Async side effects** via `email_outbox` rows + job, so a slow SMTP never blocks a request or loses a mail.
9. **Jobs are multi-instance safe.** Workers claim due pending rows or expired sending leases with a conditional update. Only the current claim token may finalize a row. Expired claims can be retried after restart. SMTP delivery is at least once and can duplicate a message if the worker crashes after SMTP accepts it.
10. **Front end:** route-level code splitting, image `srcset`/lazy, skeletons, optimistic UI where safe, React Query `staleTime` per query type, prefetch on hover/in-view, no layout shift.
11. **Observability.** `/healthz` reports database state, version and uptime. `/readyz` checks readiness. Request durations are logged. An authenticated `/internal/metrics` endpoint and business counters remain operational targets.
12. **Revisit triggers** (written in ADR-0003): sustained read p95 > 300 ms after indexes+cache → Redis cache adapter; > 50 writes/s on bookings or email fan-out > 1k/min → real queue; multi-region → read replicas.

## 8. SEO, URLs and sharing
- Public URLs are human + crawlable: `/` · `/venues/{city}/{venue-slug}` · `/venues/{city}/{venue-slug}/{resource-slug}` · `/tournaments/{slug}` · `/play/{sport-slug}/{city}` (listing landing pages) · `/players/{username}` · `/find-players/{id}` · `/announcements`.
- Slugs use lowercase kebab case within their declared uniqueness scope. V1 uses stable, immutable public slugs and server-injected metadata. Editable slugs, `slug_history`, and 301 redirects ship in v1.1.
- Admin and private pages (`/admin/*`, `/account/*`, `/checkout/*`) are `noindex`.
- SPA with real SEO without SSR framework: `src/seo/` injects per-route `<title>`, description, canonical, Open Graph/Twitter tags and JSON-LD (`SportsActivityLocation`, `Event`, `BreadcrumbList`) into the served `index.html` for known public routes; also `sitemap.xml` (paginated sitemap index) and `robots.txt`.
- Core Web Vitals budget: LCP < 2.5 s on mid-range mobile, CLS < 0.1; Lighthouse ≥ 90.

## 9. Database portability (SQLite ↔ MySQL ↔ PostgreSQL)
Rules that keep the switch cheap (ADR-0007):
1. Prisma is the only DB client. Before production, `npm run db:switch -- <provider>` rewrites the provider in `schema.prisma`, activates the provider's migration history, and rebuilds the client. Set `DATABASE_PROVIDER` and `DATABASE_URL` to match the active schema. Apply migrations using `db:setup`.
2. No raw SQL outside `apps/server/prisma/raw/` (one file per engine if ever needed). No Postgres-only features in app code (no exclusion constraints, `tstzrange`, `jsonb` operators, `FOR UPDATE`, `ILIKE`).
3. No native enums: statuses are `String` columns validated by shared Zod enums (+ CHECK constraint where the engine allows).
4. Concurrency primitives that exist everywhere: **unique constraints** and **atomic conditional updates** (`updateMany where … counter < max`).
5. Money `Int` paise, time `DateTime` UTC, JSON as `Json` only for non-queried blobs, search via `contains` (swap to full-text later behind the repository).
6. CI runs the integration + race suites on **SQLite and PostgreSQL** to prove portability. MySQL is supported *by design* (no engine-specific code) but is **not claimed as verified** until a CI job runs it.
