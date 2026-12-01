# Judging strategy — how LetsPlay earns the points

Source: GeeksforGeeks × OpenAI "Build with Codex" page (fetched 30 Nov 2026). Submit: **public GitHub repo with commit history and AGENTS.md**, a **Codex Evidence Pack** (stages and models used), and a **live URL or runnable release**. Prizes ₹3L / ₹2L / ₹1L; every valid entry gets a scorecard. The page names the stages "from Understand to Automate" (eight stages; I name only those two with certainty — confirm the rest in your workshop material).

> Timeline check: the page says the deadline is **one month from your workshop day**. You said you have 3 days. Confirm your real date and use the 3-day plan in `05-PHASE-PLAYBOOK.md`; if you have more time, spend it on the "Could" list and polish, not on new scope.

No one can guarantee a win. This kit maximises the things the rubric rewards and removes the common ways to lose points.

## Rubric → what we show → where the proof lives

| Criterion (pts) | What judges need to see | Our proof |
|---|---|---|
| Lifecycle coverage & depth (30) | Every stage has real artifacts, not a paragraph | `docs/evidence/lifecycle-map.md`: discovery notes, PRD, ADRs, code, tests, review findings, release, CI automation — each linked to commits/files |
| Codex capability use & fit (25) | Codex used for more than autocomplete, and used *appropriately* | AGENTS.md rules, 13 project skills, 5 scoped subagents, command rules, MCP (Playwright), GitHub Actions; `codex-usage.md` with one traceable example of each |
| Model & reasoning-effort discipline (20) | Right model/effort per task, with reasons | `model-routing.md` filled **as you go** (script: `npm run evidence:log`), low effort for boilerplate, high/xhigh for scheduler + concurrency + security |
| Working result & engineering craft (15) | Real, complete, usable, well built | Live URL, DB-enforced no-double-booking, tests incl. race + load, clean modular code, CI green |
| Problem & originality (10) | Real user, reason to exist | Discovery notes; wedge = book + host + find players + self-repairing tournament schedules |

75 points are process. But a weak product makes the process evidence look hollow, so the product must also be genuinely good.

## The "industry-grade, not vibe-coded" signals (cheap and visible)
1. Constraint in the database, not hope in the app — plus a test that races 20 buyers.
2. Independent validator for the scheduler; infeasibility reports instead of bad schedules.
3. Idempotent, signature-verified payment handling (mock gateway behind a real interface).
4. Authz matrix tests (401/403/other-user) on every route.
5. Measured numbers: load-test p95, test counts, Lighthouse — from real runs saved in evidence.
6. ADRs for decisions, an honest limitations section, CI badge.

## Mistakes that lose points
- Writing the evidence pack at the end from memory. (Log as you go.)
- Using one model/effort for everything. (Show deliberate variation.)
- Claiming scale you did not measure. (Say "tested to X concurrent users on free tier".)
- Real-looking payments. (Always label TEST MODE.)
- Scope creep that leaves features half-working. (Follow the cut order.)
- A live link that needs sign-up or is asleep. (Guest browsing works; warm the server before judging.)

## The 4-minute judge path (design the README and demo around it)
1. 1-sentence problem + live link (opens straight into the browse experience).
2. 60–90 s video: guest picks slot → signs up at confirm → test pay → booked → host tournament → schedule → venue down → repaired.
3. Evidence index: lifecycle map, model routing, Codex usage, release record.
4. Limitations and what's next.
