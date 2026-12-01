# AGENTS.md — LetsPlay engineering constitution

Read this first, every session. It is the contract between the humans and every Codex agent on this repo.
Deeper, folder-scoped rules live in `apps/server/AGENTS.md`, `apps/web/AGENTS.md`, `packages/scheduler/AGENTS.md` — read the one for the folder you edit.

## Product in one paragraph
LetsPlay is a BookMyShow-style sports platform: **browse and book** arenas / courts / turfs (guest-friendly, sign up only at checkout), **host or join tournaments**, **find players**, follow announcements. Public site at `/`, admin console at `/admin` (super admin, admin staff, and approved organizers with limited, scoped rights). Mobile-first UI that feels like an app on phones and expands on desktop. Payments go through a `PaymentProvider` interface; a clearly labelled **TEST MODE** mock gateway is the only provider shipped.

## Stack (decided — change only through an ADR in `docs/adr/`)
| Layer | Choice |
|---|---|
| Monorepo | npm workspaces: `apps/web`, `apps/server`, `packages/shared`, `packages/scheduler` |
| Web | React 18 + Vite + TypeScript + Tailwind, React Router (lazy routes), TanStack Query, react-hook-form + Zod |
| Server | Node 22 + Express + TypeScript, Zod, pino, helmet, express-rate-limit, nodemailer |
| DB access | **Prisma ORM behind a repository layer** — DB engine is config, not code (SQLite / MySQL / PostgreSQL) |
| Default DB | PostgreSQL (local via docker compose, CI, prod). SQLite supported for zero-install demos |
| Auth | JWT access token (15 min) + rotating opaque refresh token, httpOnly cookies, CSRF double-submit |
| Scheduler | `packages/scheduler` — pure TypeScript, zero I/O |
| Tests | Vitest + supertest, Playwright, scripts in `scripts/` |

## Commands (the definition of "works")
```
npm run dev              # web (vite) + server (tsx watch)
npm run typecheck && npm run lint
npm test                 # unit + integration (uses DATABASE_URL)
npm run test:race        # N parallel buyers, one slot => exactly one winner
npm run test:e2e         # Playwright journeys
npm run build            # web build copied into apps/server/public, server compiled
npm run db:setup         # migrate deploy + seed (one command => working DB with sample data)
npm run db:reset         # drop, migrate, seed (dev/test only; refuses in production)
npm run db:switch -- postgresql|mysql|sqlite   # rewrite provider + regenerate baseline (pre-production only)
npm run check:unused     # knip: dead files/exports/deps fail the build
npm run format           # prettier
npm run evidence:log     # append an entry to docs/evidence/build-log.md
```
A task is **done** only when typecheck, lint, `check:unused`, tests and build pass and an evidence entry exists.

## Non-negotiable rules
1. **Availability is enforced by the database, portably.** Every booking owns one `booking_slots` row per slot unit; `UNIQUE(resource_id, slot_start)` is the lock. Never "check then insert". Unique violation (Prisma `P2002`) → HTTP 409 `SLOT_TAKEN`. See ADR-0002.
2. **Holds expire.** A hold lasts `HOLD_MINUTES` (5). Stale holds on the target resource are expired inside the same transaction before inserting, and by a sweeper job.
3. **No schedule is published unless `validateSchedule()` returns zero hard violations.** The validator is independent of the generator.
4. **Money is integer paise. Time is UTC `DateTime`;** convert only at the UI edge.
5. **Payment state changes only through signature-verified calls** and are idempotent (same event twice = same result).
6. Every API route declares an access policy and validates applicable inputs. Public routes admit guests. Protected routes require authentication and the relevant permission or ownership check. Unsafe browser requests require CSRF and Origin checks. Payment webhooks require signature verification in place of browser-session checks. Test malformed input and each access outcome applicable to the route, including guest success for public routes and 401, 403, or other-owner 404 for protected routes.
7. **`packages/scheduler` stays pure** — no DB, HTTP, clock or `Math.random`; time and seed are passed in.
8. **Layering is strict:** `route → controller → service → repository → Prisma`. Within server runtime code, `src/lib/prisma.ts` may import Prisma to initialize the client. Repositories may import Prisma for persistence. Services define transaction scope through `unitOfWork()` and receive transaction-bound repositories. Prisma types stay inside the persistence layer. Prisma CLI and seed scripts are outside the runtime lint boundary. Only services hold business rules. Controllers never touch the DB. See `docs/10-ARCHITECTURE-STANDARDS.md`.
9. **One place for everything shared:** constants, error codes, response envelope, permissions, enums live in `packages/shared` or `apps/server/src/constants`. No magic strings/numbers in feature code. Config is read only in `src/config/env.ts`.
10. **No new dependency without a one-line ADR.** No secrets in git. `.env.example` is the only env file committed.
11. Mock payments always show a visible "TEST MODE — no real money" label.
12. Comment the *why* (invariants, trade-offs) at top of every module and on every non-obvious block. Public functions get TSDoc.

13. **Clean code:** no dead code, no commented-out code, no TODO without an issue, files ≤200 lines, one responsibility per file. Delete what you replace.
14. **Scope guard:** build only v1 items in `docs/01-PRD.md`. Anything in `docs/11-ROADMAP.md` is out of scope without an ADR.
15. **Debug from evidence:** use `logs/dev.log`, request ids, Playwright traces and screenshots before asking the human to describe a problem.
16. **No guessing:** verify libraries, flags and APIs against `package.json`, installed docs or existing code before using them; say "unsure" instead of inventing.

Doc map: `docs/INDEX.md`. Human conventions: `CONTRIBUTING.md`.

## Ownership (parallelise review and exploration, not edits)
| Agent | Owns (may edit) | Effort |
|---|---|---|
| lead (main Codex) | everything not listed below, integration, final merge | per task |
| `architect` | `docs/`, `apps/server/prisma/` (design + schema + ADRs) | high |
| `scheduler` | `packages/scheduler/` | high / xhigh |
| `qa` | `**/*.test.ts`, `tests/`, `scripts/*-test.mjs` | medium |
| `security` | read-only; writes findings to `docs/evidence/review-findings.md` | high |
| `evidence` | `docs/evidence/` | medium |

## Skill routing
| When the task is about... | Load skill |
|---|---|
| Problem, users, scope, competitor gaps | `product-discovery` |
| Architecture, schema, scaling, ADRs | `system-design-review` |
| Folders, layers, config, errors, envelope, naming | `backend-architecture` |
| Slots, holds, double-booking, races | `booking-concurrency` |
| Checkout, gateway, webhooks, refunds | `mock-payments` |
| Fixtures, venue conflicts, repair | `tournament-scheduler` |
| Login, JWT, refresh, CSRF, roles, permissions, validation | `rbac-security` |
| Writing or reviewing tests, load test | `test-engineering` |
| Screens, tokens, responsive layout, motion, copy | `ui-design-system` (+ installed `frontend-design`) |
| Find-players, announcements, profiles, achievements, CMS | `community-features` |
| Deploy, CI, env, DB switch, rollback | `release-engineering` |
| Anything broken, failing, slow, or looks wrong | `debugging` (read `logs/dev.log` and test artifacts yourself first) |
| Logging evidence, packaging submission | `evidence-pack` |

## Workflow per task
1. Plan first for anything touching more than 3 files (plan goes in the PR description).
2. Commit after every completed task using Conventional Commits. Push at the end of each phase. Use small branches and commits. Trailer: `Assisted-by: Codex (<model>, <effort>)`.
3. Run the commands above. Fix, don't skip.
4. `npm run evidence:log -- --task "..." --model "..." --effort high --skill booking-concurrency --result "..."`.
5. Ask the `security` agent for a read-only review before merging anything touching auth, payments or booking.

## Style
Small modules with explicit types; typed errors (`AppError` with `code`, `status`); structured logs that never contain tokens, passwords or card-like data; consistent API envelope (`{ success, data, meta }` / `{ success:false, error }`); self-documenting names with the suffix conventions in `docs/03-DATA-MODEL.md`.
