# Test plan

| # | Test | Level | Proves | Command |
|---|---|---|---|---|
| T1 | Duplicate `(resource_id, slot_start)` rejected, adjacent allowed; multi-unit partial overlap fails whole booking | integration (SQLite + PostgreSQL) | DB uniqueness is the lock | `npm test` |
| T2 | 20 parallel holds, one slot → 1×201, 19×409, 1 active booking, correct slot rows; ×5 runs; on both engines | race | no double booking under contention | `npm run test:race` |
| T3 | Expired hold is re-bookable; confirm after expiry fails | integration | hold lifecycle | `npm test` |
| T4 | Idempotency-Key replay returns same booking | integration | safe retries | `npm test` |
| T5 | Signature valid / invalid / tampered amount | unit+integration | payment authenticity | `npm test` |
| T6 | Webhook replay + order-of-arrival both ways | integration | payment idempotency | `npm test` |
| T7 | Pay-after-expiry → payment paid, booking expired, refund created | integration | money consistency | `npm test` |
| T8 | Authz matrix: 401/403/404-other/400 for each route | integration | access control | `npm test` |
| T9 | 10 teams race for last tournament spot → 1 wins | race | capacity invariant | `npm run test:race` |
| T10 | Scheduler: generated schedules validate (seeded loops, many sizes) | property | generator correctness vs independent validator | `npm test` |
| T11 | Repair never moves completed/pinned; zero violations; deterministic | property | repair correctness | `npm test` |
| T12 | Infeasible inputs return reasons, never invalid schedule | unit | honesty of failure | `npm test` |
| T13 | Publish rejected when validator finds a violation | integration | gate | `npm test` |
| T14 | LFG overfill race; achievements idempotent; private tournament hidden | integration | community invariants | `npm test` |
| T15 | E2E: guest browse → pick slot → signup at confirm → test pay → ticket | e2e | headline journey | `npm run test:e2e` |
| T16 | E2E: host creates tournament → 16 teams → generate → court down → repair → publish | e2e | signature feature | `npm run test:e2e` |
| T17 | Load: ramp readers on slot grid + writers on holds | load | latency/throughput on real host | `node scripts/load-test.mjs <URL>` |
| T18 | Lighthouse on home + slot page | audit | UX quality | manual, screenshot to evidence |
| T19 | Auth: refresh rotation, reuse of old refresh token revokes family, expired/forged JWT rejected, cookie flags (httpOnly/Secure/SameSite) | integration | session security | `npm test` |
| T20 | CSRF: unsafe request without/with wrong `X-CSRF-Token` → 403 `CSRF_INVALID`; webhook exempt but signature-checked | integration | CSRF defence | `npm test` |
| T21 | CORS allow-list: allowed origin gets headers, others none; credentials never with `*` | integration | CORS | `npm test` |
| T22 | Organizer: cannot read/modify others' venues/tournaments (404); create beyond limit → 409 `LIMIT_REACHED`; no `/admin` CMS access (403) | integration | scoped RBAC | `npm test` |
| T23 | Role matrix (user/organizer/admin/super_admin) per admin route | integration | permission map correct | `npm test` |
| T24 | Email outbox: SMTP failure retries with backoff, request still succeeds; verify/reset tokens single-use | integration | reliable email | `npm test` |
| T25 | SEO: public route HTML contains title/canonical/JSON-LD; admin route has `noindex`; sitemap valid; old slug 301s | integration | crawlability | `npm test` |
| T26 | DB switch: `db:switch` SQLite→PostgreSQL then `db:setup` + suite green | script/CI | portability claim | CI matrix |
| T27 | Response contract: every endpoint returns the envelope; error responses never contain stack/SQL | integration | uniform API | `npm test` |

Record each run's result (counts, duration, date) in `docs/evidence/release.md`. Any failing test found by `qa` becomes a bug entry in `review-findings.md` with the fixing commit.

Reporting claims: only publish numbers from saved runs. Say what hardware/tier they were measured on (e.g. "free-tier web service + Neon free, warm, 50 virtual users").
