# Release record

- Tag:
- Live URL:
- Commit:
- CI run:
- Deployed at (UTC):
- Test counts: unit __ / integration __ / race __ runs / e2e __
- Race test: N=__ parallel, result: 1 winner (attach output)
- Load test: users __, p50 __ ms, p95 __ ms, error rate __ (infra: __; attach file)
- Lighthouse: home __ / slot page __ (perf, a11y)
- Known limitations:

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
