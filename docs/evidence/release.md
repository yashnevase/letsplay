# Release record

## v1.0.0 release candidate

| Field | Verified state |
|---|---|
| Tag | `v1.0.0` planned. Production tagging is pending host configuration and a verified public origin. |
| Candidate commit | `b8091b0` on `main` |
| Live guest URL | Pending. GitHub had no production deployment or homepage URL during the rehearsal. |
| CI run | Passed. [Candidate main-branch run 47259817032](https://github.com/yashnevase/letsplay/actions/runs/47259817032) |
| Deployment UTC | Pending production provisioning. |
| Local tests | 91 PostgreSQL tests passed. SQLite passed 90 and skipped the PostgreSQL-specific suspension race. Seven Chromium journeys passed, with the known optional regression and two screenshot jobs skipped. Typecheck, lint, Knip and build passed. |
| Booking race | Five rounds on each engine. Each round had 20 concurrent buyers, one winner, nineteen `409 SLOT_TAKEN` responses, one active booking and one slot row. |
| Production rehearsal | Fresh PostgreSQL applied both migrations. Two reference-data runs left exactly three cities and six sports. The production demo guard rejected the demo seed. The healthy v1.0.0 build and guest smoke checks passed locally. [Switch and release rehearsal](db-switch-v1.0.0.md) |
| Load summary | Local paced runs used four workers at eight requests/s. After the fix, slots p50/p95/p99 were 2.9/5.3/90.6 ms and home 2.7/5.3/127.6 ms. Both had zero errors and peaked at one open PostgreSQL connection. [Raw results and EXPLAIN plans](load-test-2026-12-03.txt) |
| Lighthouse | Local mobile performance and accessibility were 81/100 on home and 91/100 on the Indiranagar Sports Hub venue page. [Scores](lighthouse-2026-12-03.json) |

The local benchmark does not establish deployed capacity. The checkout countdown after booking confirmation remains a known issue. [Finding 24](review-findings.md)

The preceding GitHub run passed the PostgreSQL and production-smoke jobs. Its SQLite capacity race hit the test timeout. The candidate CI runs SQLite fixture files serially and gives each Prisma client a single SQLite connection. The race tests still send concurrent HTTP requests. [Preceding CI run](https://github.com/yashnevase/letsplay/actions/runs/47098604774)

## QA verification on 2026-12-03

The QA agent added the administrative role matrix and access-token rejection check. The browser runs used local Chromium against PostgreSQL on the Windows development workstation. The tournament journey registers its 16 teams through the authenticated HTTP API and uses the browser for creation, publication, repair, and republication.

| Test | What it proves | Result |
|---|---|---|
| Administrative authorization (T8, T22, T23) | Twenty routes enforce explicit policies for guests, users, organizers, admins, and super admins. Authorized callers receive validation errors for malformed input. Existing integration tests cover private ownership and organizer quotas. | Passed 100 role probes, 20 malformed-input probes, and 10 missing-CSRF probes. |
| Authentication and CSRF (T19–T21) | Refresh rotates and reuse revokes the family. Expired and foreign-signed access tokens are rejected. Cookie flags, Origin, missing or mismatched CSRF tokens, and credentialed CORS are checked. | Passed. |
| Payment replays (T5–T7) | Signed webhook and browser verification can arrive in either order without double settlement. Duplicate events and amount or signature tampering are handled. A late capture is refunded. | Passed. |
| Booking contention (T1–T4) | Twenty simultaneous holds leave one active booking and one slot row per round. Adjacent slots, expiry, idempotency, and atomic multi-slot overlap rejection are also checked. | PostgreSQL and SQLite each passed five rounds, with one HTTP 201 and nineteen HTTP 409 per round. |
| Tournament capacity (T9) | One of ten competing registrations gets the last spot. Expiry releases capacity once. | Passed on both databases via `npm test`. |
| Scheduler and publication (T10–T13) | 66 seeded generation cases are deterministic and pass the independent validator. Four tournament-scale repair cases preserve completed and pinned matches. Invalid drafts and conflicted replacement writes preserve prior state. | Passed. |
| Guest checkout (T15) | Select a slot, sign up at checkout, verify by email link, complete mock payment, and open the QR ticket. | Passed in Chromium. The test reads the email link from the outbox with local SMTP unavailable. |
| Host tournament (T16) | Schedule 16 teams, shut a court for the full event, preview a repair with zero hard violations, then atomically replace the published schedule. | Passed in Chromium with 120 fixtures. |
| Confirmed checkout countdown | Confirmation should remove the original hold clock. | Failed on demand. Expected zero hold-status labels and found one. See [finding 24](review-findings.md). |

`npm test` passed 78 tests in 30 files on PostgreSQL (23.14 s) and SQLite (30.90 s). The final Chromium suite passed seven tests with two workers (12.4 s). The opt-in regression and two screenshot capture jobs were skipped. The opt-in regression failed at its expected assertion when run separately. Typecheck, lint, Knip, and the build passed. No application code changed.

To reproduce finding 24, set `RUN_KNOWN_REGRESSIONS=true` in the environment and run `npm run test:e2e -- --workers=1 known-regressions.spec.ts` with a seeded test database.

## Security and architecture review on 2026-12-03

- PostgreSQL passed 90 tests across 36 files in 31.34 s with four test workers. SQLite passed 89 in 36.53 s and skipped the PostgreSQL-specific publication race.
- PostgreSQL and SQLite each passed five 20-buyer booking races. Every round returned one `201`, nineteen `409 SLOT_TAKEN` responses, one active booking, and one slot row.
- Typecheck, lint, Knip and the production build passed. The metadata regression measures one SQL statement for a populated tournament's head (seven before the fix).
- Chromium passed seven journeys in 17.3 s with two workers. The known checkout countdown regression and two optional screenshot jobs were skipped.
- The load harness separates throttle responses and success latency. Its loopback fixture test does not establish deployed capacity or latency.

The individual fixes and regressions are listed in [review findings](review-findings.md).

## Local load test and mobile Lighthouse on 2026-12-03

Each paced endpoint run used four workers, eight requests per second, and 80 successful requests. After the fix, peak open PostgreSQL connections during a cold home read fell from seven to one. Home p95 changed from 4.3 ms to 5.3 ms and p99 from 245.7 ms to 127.6 ms. Slot grid p95 stayed at 5.3 ms. All paced runs had zero errors. The unpaced baseline mostly returned HTTP 429 under the configured rate limit. [Raw load results and EXPLAIN plans](load-test-2026-12-03.txt)

| Page | Performance | Accessibility | Best practices | SEO |
|---|---:|---:|---:|---:|
| Home | 81 | 100 | 96 | 100 |
| Indiranagar Sports Hub | 91 | 100 | 96 | 100 |

Lighthouse 13.7.0 ran in mobile mode with simulated throttling against the local build. [Scores and web vitals](lighthouse-2026-12-03.json)
