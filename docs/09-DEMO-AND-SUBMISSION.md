# Demo script and submission checklist

## 90-second demo (record it; also be ready to do it live)
1. (0:00) Phone-sized browser, **no login**. Home → Venues → pick a turf → slot grid shows live states. "No sign-up needed to browse."
2. (0:15) Tap Sat 6 pm. Sheet opens, hold timer starts. Tap Confirm → **sign-up appears only now**. Create account (2 fields).
3. (0:30) Test checkout, TEST MODE banner, simulate success → ticket with booking code.
4. (0:40) Split screen / second browser: try the same slot → "Just booked — 3 alternatives". Flash the race-test output: 20 parallel buyers, 1 winner.
5. (0:50) Host console: tournament with 16 teams, 3 courts → **Generate** → validator shows 0 violations.
6. (1:05) Mark two rounds complete. "Court 2 is closed." → **Repair** → diff: "7 matches moved, 0 violations, completed matches untouched."
7. (1:20) `/admin` top-bar console: super admin publishes a banner and approves an organizer application (audit entry shown); organizer view shows reduced menu + limit meter. Find-players card and a profile with achievements.
8. (1:30) End card: live URL, repo, evidence pack link.

Backup plan: pre-recorded video + seeded demo data reset script (`npm run db:reset`). Warm the server 5 min before.

## Submission checklist (cross-check with the actual form)
- [ ] Public repo, new project, commit history shows incremental work (no single mega-commit)
- [ ] `AGENTS.md` at root (+ `.agents/skills`, `.codex/` committed)
- [ ] Tests present and passing in CI (badge in README)
- [ ] Live URL works without sign-up; cold-start note in README
- [ ] Evidence pack: build-log, model-routing, lifecycle-map, codex-usage, review-findings, release
- [ ] Models/efforts recorded are the ones really used; varied by task
- [ ] README: problem, demo link/video, architecture diagram, how to run, evidence index, limitations
- [ ] No secrets in git history (`git log -p | grep -i secret` sanity check; rotate if leaked)
- [ ] One-command setup works from a clean clone (`docker compose up -d && npm i && npm run db:setup && npm run dev`); `db:switch` demonstrated once
- [ ] TEST MODE labels visible; README states no real money is processed
- [ ] Submitted before the deadline (**one month from your workshop day** — compute the exact date; submit ≥ 6 h early)

## Honest limitations section (judges like it)
"Payments are a test gateway behind a provider interface. Scale numbers were measured on free-tier infrastructure with N virtual users. The scheduler handles up to ~X teams in under Y seconds; beyond that it returns a best-effort/infeasible report. No notifications beyond in-app."
