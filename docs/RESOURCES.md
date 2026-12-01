# Resources — what is verified and what is not

Legend: ✅ I opened/fetched it while preparing this kit · ⚠️ came from earlier chat answers or my memory; **verify before depending on it**.

## Competition
- ✅ Hackathon page: https://www.geeksforgeeks.org/build-with-codex-access-code (weights, submission items, prizes, 1-month window from workshop day)
- ✅ skills.sh directory (install with `npx skills add <owner/repo>`): https://www.skills.sh/

## Community skills worth installing (from the skills.sh leaderboard — I could see names/owners, not read their contents; read each SKILL.md and check https://www.skills.sh/audits before installing)
| Purpose | Install |
|---|---|
| Distinctive UI design | `npx skills add anthropics/skills` → `frontend-design` |
| React performance rules | `npx skills add vercel-labs/agent-skills` → `vercel-react-best-practices`, `web-design-guidelines` |
| Postgres best practices | `npx skills add supabase/agent-skills` → `supabase-postgres-best-practices` (generic Postgres advice) |
| Planning & specs (grill-me, to-prd, to-tickets, domain-modeling, code-review, diagnosing-bugs) | `npx skills add mattpocock/skills` |
| Brainstorming / systematic debugging | `npx skills add obra/superpowers` |
| UI polish | `nextlevelbuilder/ui-ux-pro-max-skill`, `leonxlnx/taste-skill` (design-taste-frontend) |
Install only 3–5; every extra skill costs context and muddies the "controlled use of Codex" story. Log which ones you installed and why in `codex-usage.md`.

## Engineering references
- ✅ Postgres exclusion constraints for double-booking: https://dev.to/ripazocom/preventing-double-bookings-with-postgresql-exclusion-constraints-5efn
- ✅ NestJS booking tutorial (Drizzle + exclusion constraint, 409, race test of 10 users; notes check-then-insert accepted 5–10 bookings in test): https://docs.nestjs.com/tutorials/booking-system
- ✅ Supabase range columns: https://supabase.com/blog/range-columns
- ✅ Better Stack, PG18 `WITHOUT OVERLAPS` (alternative syntax if your Postgres is 18+): https://betterstack.com/community/guides/databases/postgres-temporal-constraints/
- ✅ Razorpay Standard Checkout (order → checkout → signature verify → webhooks; test keys `rzp_test_…`): https://razorpay.com/docs/developer-tools/integrations/standard-checkout/
- ✅ Example of a hackathon project using Razorpay test mode + HMAC webhooks + Vitest suite: https://github.com/Dakshx07/Recoup

## From earlier chat answers — unverified by me ⚠️
- `awesome-codex-skills` (ComposioHQ), `codex-review`, `solve-constraint-puzzle`, `propagate-then-search`, `constraint-satisfaction-solver`, `hackathon-submission-builder`, `Devfolio plugin`
- `Axelwickm/or-tools-wasm` (OR-Tools in WASM/Node) — check it installs and solves in your Node version before using; the kit keeps it optional.
- `shmzl1/campus-tournament-agent` — reference for tournament rescheduling UX.
- Codex custom-agent TOML field names, `.codex/rules` syntax, `[agents]` config keys — I wrote them from memory of the Codex docs; check against your version.

## Codex docs to open on Day 0
AGENTS.md guide · Skills · Subagents/custom agents · Rules · MCP · GitHub Action (needs an API key; optional, don't make deployment depend on it).

## Competitors to cite after you check them yourself (don't copy claims blindly)
Playo, Hudle, CricHeroes, iBookSports, KIBI Sports.

## Added for the new foundation (verify before relying)
- ⚠️ Prisma docs (schema, migrate, multiple providers), Zod, express-rate-limit, helmet, nodemailer, Mailpit, argon2 — confirm current versions when Codex installs them (each needs a one-line ADR per AGENTS.md rule 10).
- The Postgres exclusion-constraint links above remain useful background, but ADR-0002 chooses a portable unique-slot-row design; PG exclusion is optional hardening only.
- OWASP cheat sheets (Session Management, CSRF Prevention, Password Storage, JWT) are the reference for `rbac-security`.
