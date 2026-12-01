# Review findings

| # | Source (security/qa/architect) | Severity | File:line | Finding | Fix commit | Regression test |
|---|---|---|---|---|---|---|

| 1 | Security agent, v1 schema phase | High | `scripts/db.mjs`, `apps/server/prisma/seed.ts` | A shared database URL could reach a forced reset or demo seed when production mode was absent. | `b3f3ec4` adds local-target guards to the database tools and seed entry point | `apps/server/prisma/db-safety.test.ts` |

## Gaps / accepted risks
