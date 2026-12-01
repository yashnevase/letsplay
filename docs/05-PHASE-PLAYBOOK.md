# Phase playbook — run it like a small tech team

Eight stages (confirm names against the submission form): **Understand → Plan → Design → Build → Test → Review → Release → Automate.** Below, the stages are laid over a **3-day sprint**. Each phase has: goal, who (agent/skill), model effort, exit gate, evidence to log. If you have more than 3 days, keep the gates and spend the extra time on the "Could" list and polish.

Effort guide (use the models/efforts your Codex client actually offers; record what you picked): low/medium for boilerplate, UI wiring, docs; high for schema, API design, payments, reviews; xhigh for scheduler/repair and concurrency design.

## Two rules that protect the schedule
1. **Walking skeleton first.** By the end of Day 1, a *deployed* URL must let a guest browse → sign in → hold → mock-pay → see a ticket, even if ugly. Breadth and polish come after.
2. **Deploy early, deploy often.** Free web service + free managed Postgres wired on Day 1 (verify current free tiers); every merge to main should be deployable.

## Day 0 (1–2 h, before anything) — Setup (also: `docker compose up -d` for Postgres + Mailpit)
- Create public repo `letsplay`; unzip this kit into it; commit "chore: add AGENTS.md, skills, agents, docs" (this commit is itself evidence).
- Install community skills (see `RESOURCES.md`), enable Playwright MCP, check `codex --version`, and verify `.codex/*.toml` field names against your version's docs.
- Push; enable GitHub Actions; add the CI workflow. **CI exists from the first hour.**
- Gate: repo public, CI runs (even if only lint), `npm run evidence:log` works.

## Day 1 — Understand · Plan · Design · Build core
| # | Phase | Who / skill | Effort | Exit gate |
|---|---|---|---|---|
| 1.1 | Understand (1.5 h) | lead + `product-discovery` | medium | 3–5 interview notes (even short), `problem.md`, `competitors.md`, `scope.md` |
| 1.2 | Plan (1 h) | `architect` + `system-design-review` | high | PRD frozen (01), ADRs 0001–0009 (pre-written) verified/amended, task list in GitHub issues |
| 1.3 | Design (1.5 h) | `architect`, `ui-design-system` | high / medium | Prisma schema from `03-DATA-MODEL.md` migrated on PostgreSQL **and** SQLite, seed works; wireframes of 6 key screens (Figma/AI image) mobile + desktop |
| 1.4 | Foundation scaffold (2 h) | lead + `backend-architecture` | medium | layers, config, envelope, errors, lint boundary rules, example module + test, `/healthz`, SPA served, CI green on SQLite + PostgreSQL |
| 1.5 | Build: auth (JWT+refresh+CSRF), RBAC, organizer apply/approve, catalog, slot grid, SEO (3–4 h) | lead + `rbac-security` | high for auth, medium rest | guest browse works; token rotation tests; organizer approved and limited; admin approves venue |
| 1.6 | Build: booking core (2 h) | lead + `booking-concurrency` | **high** | hold → expire → conflict logic; **race test green** |
| 1.7 | Deploy the minimal payment-to-ticket flow | lead + `mock-payments` | high | guest browse → sign in → hold → signature-verified test payment → ticket at the deployed URL |

Day-1 evidence: discovery notes, ADRs, migration, race-test output, first 5+ log entries.

## Day 2 — Harden payments, build tournaments, scheduler, community · Test
| # | Phase | Who / skill | Effort | Exit gate |
|---|---|---|---|---|
| 2.1 | Payment webhook hardening and replay coverage (2 h) | lead + `mock-payments`; `security` review | high | verify + webhook idempotent; tampered signature rejected; TEST MODE label |
| 2.2 | Tournaments (2 h) | lead | medium | create/open/register with capacity lock + entry-fee payment |
| 2.3 | Scheduler (3–4 h) | `scheduler` + `tournament-scheduler` | **xhigh** | generate + independent validator + repair; property tests green; demo scenario numbers recorded |
| 2.4 | Community + admin + CMS (2–3 h) | lead + `community-features` | medium | LFG, profile/achievements, announcements, banners/home sections, admin console + audit log |
| 2.5 | Test pass (1 h) | `qa` + `test-engineering` | medium | authz matrix, payment replay, scheduler properties, Playwright journey #1 |

Day-2 evidence: model-routing rows with *different* efforts, scheduler property-test output, security findings #1.

## Day 3 — Review · Release · Automate · Present
| # | Phase | Who / skill | Effort | Exit gate |
|---|---|---|---|---|
| 3.1 | Review (1.5 h) | `security` (read-only) + `architect` | high | `review-findings.md`; fix high/med findings with regression tests |
| 3.2 | UI polish (2.5 h) | lead + `ui-design-system` | medium | home, slot page, ticket, tournament page, admin dashboard polished; Lighthouse ≥ 90 on 2 pages |
| 3.3 | Load + hardening (1 h) | `qa` | medium | `load-test.mjs` run on the deployed (or staging) URL; numbers saved; fix top bottleneck |
| 3.4 | Release (1.5 h) | lead + `release-engineering` | high | tagged `v1.0.0`; live URL; migrations ran; smoke test passes; demo data seeded |
| 3.5 | Automate (0.5 h) | lead | medium | CI on PR + deploy-on-tag; nightly race test or evidence check |
| 3.6 | Evidence + demo (2 h) | `evidence` + `evidence-pack` | medium | all files in `docs/evidence/` complete, README, demo video, form fields checked |

## Daily rhythm
Morning: plan the day's 3 outcomes; each as a GitHub issue with acceptance test. Work in small branches; per task: plan → implement → run commands → `evidence:log` → commit with `Assisted-by` trailer. End of day: run full suite, update lifecycle map, push.

## If you slip (use the cut order in the PRD)
Never cut: booking core + race test, payments, admin approval, CI, evidence. Cut first: Could list, standings, knockout view. Keep the repair engine even if its UI is basic — the diff table is enough.

## Using Codex deliberately (what earns the capability and effort points)
- **Nested AGENTS.md** per folder keeps each session scoped (root + `apps/server` + `apps/web` + `packages/scheduler`).
- **Plan before code** for multi-file work; paste the plan in the PR. **Fresh session per phase.**
- **Effort routing:** low = orientation/boilerplate/docs; medium = CRUD modules, UI wiring; high = auth, payments, schema, reviews; xhigh = booking race design, scheduler/repair. Log each choice and the reason via `evidence:log`.
- **Subagents for isolation:** `architect` (schema/ADR), `scheduler`, `qa` (breaks things, edits tests only), `security` (read-only review), `evidence`. Parallelise review/exploration, not edits.
- **Skills** are loaded by the routing table; mention the skill in every prompt and log it.
- **MCP:** Playwright for screenshots and E2E. **Rules** guard dangerous commands. **GitHub Actions** is the automation stage.
- **Post-v1 changes** use "change prompts" (end of `06-CODEX-PROMPTS.md`) so every later edit still follows the foundation.
