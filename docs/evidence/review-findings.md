# Review findings

| # | Source (security/qa/architect) | Severity | File:line | Finding | Fix commit | Regression test |
|---|---|---|---|---|---|---|
| 1 | Security agent, v1 schema phase | High | `scripts/db.mjs`, `apps/server/prisma/seed.ts` | A shared database URL could reach a forced reset or demo seed when production mode was absent. | `b3f3ec4` adds local-target guards to the database tools and seed entry point | `apps/server/prisma/db-safety.test.ts` |
| 2 | Security agent, auth phase | High | `modules/auth/service.ts`, `session-service.ts` | Verification could activate a password selected by an unverified signup caller. | `663ccd2`. Mailbox owner selects the active password on redemption. Login and refresh require verification. | `apps/server/src/modules/auth/account.test.ts` |
| 3 | Security agent, auth phase | Medium | `modules/auth/service.ts` | An anonymous reset request could invalidate an outstanding link or expose membership through latency. | `663ccd2`. Coalesce issuance per account, keep existing links valid until use or expiry, and set a minimum response time. | `apps/server/src/modules/auth/account.test.ts` |
| 4 | Security agent, auth phase | Medium | `apps/server/src/app.ts` | A reverse proxy could collapse rate limits into a shared proxy IP bucket. | `663ccd2`. Allow explicit trusted proxy addresses through `TRUST_PROXY`. | Transport suite exercises the rate limiter with direct connections. |
| 5 | Security agent, discovery phase | Medium | `apps/server/src/app.ts` | Database-backed public SEO routes were outside the read limiter. | The sitemap and SPA routes now share a separate public read limiter. | Catalog and sitemap Chromium scenarios |
| 6 | Security agent, discovery phase | Medium | `apps/server/src/modules/discovery/repository.ts` | SQL wildcard escaping differed across providers. | Search validates plain text and rejects wildcard and escape characters consistently. | `apps/server/src/modules/discovery/catalog.test.ts` |
| 7 | Security agent, booking phase | Medium | `apps/server/src/modules/bookings/service.ts` | Payment settlement will need confirmation bound to the same database transaction. | Internal confirmation is in place. The payment flow owns the shared settlement transaction. | `apps/server/src/modules/bookings/lifecycle.test.ts` verifies the conditional transition. |
| 8 | Security agent, booking phase | Low | `docs/04-API-SPEC.md` | The API did not specify whether the cutoff instant was eligible. | The spec now states the inclusive cutoff for future slots. | `apps/server/src/modules/bookings/lifecycle.test.ts` |
| 9 | Security agent, payments phase | Medium | `apps/server/src/modules/payments/settlement-service.ts` | A competing simulation could produce a success callback after a decline had won. | 5c94054. Check terminal state under the payable lock before recording the event or returning proof. | `apps/server/src/modules/payments/refund.test.ts` |
| 10 | Security agent, payments phase | Medium | `apps/server/src/modules/payments/result-service.ts` | An order replay showing raw paid status could falsely imply that a booking was confirmed while a refund was pending. | 5c94054. Reuse the refund-aware response for replay and require a confirmed booking code on the receipt. | `apps/server/src/modules/payments/refund.test.ts` |

## Gaps / accepted risks

The review follow-up confirmed the high-severity fix and found no new high-severity issues. The response-time floor reduces timing leakage. Slow database requests can exceed it.

The payment follow-up confirmed both medium fixes and found no high-severity issues.
