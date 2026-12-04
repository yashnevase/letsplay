# SQLite to PostgreSQL release rehearsal

Run on 2026-12-03 in the Windows development workspace with Node 22, Prisma 6.19.0 and local PostgreSQL 18.1. The SQLite and PostgreSQL targets were separate local databases.

| Step | Observed result |
|---|---|
| `npm run db:switch -- sqlite` | Prisma validated the SQLite schema, activated the checked SQLite migration history and regenerated the client. |
| `npm run db:setup` with `NODE_ENV=test` and a fresh SQLite file | Both migrations applied. Local demo initialization completed. |
| SQLite integration and booking contention | 90 tests passed and one PostgreSQL row-lock test was skipped. Five 20-buyer races each produced one `201`, nineteen `409 SLOT_TAKEN` responses, one active booking and one slot row. |
| `npm run db:switch -- postgresql` | Prisma validated the PostgreSQL schema, activated the PostgreSQL migration history and regenerated the client. The tracked schema and migration diff was empty after restoration. |
| `npx --no-install prisma migrate deploy --schema apps/server/prisma/schema.prisma` on fresh PostgreSQL | `20261201000000_baseline` and `20261202000000_knockout_match_sources` applied successfully. |
| `NODE_ENV=production npm run db:setup` | The migration command completed with all 24 application models still empty. |
| `npm run db:reference` twice on the production-mode fixture | Three cities and six sports. Zero rows in the other 22 models, including users, venues, bookings, payments, tournaments and audit records. Direct demo seed invocation exited nonzero with the production guard. |
| `npm run smoke -- http://127.0.0.1:43175 v1.0.0` | Passed the healthy version, guest home API, city reference API and built SPA checks. The same command with `v0.0.0` exited nonzero. |

The switch changes the active schema and migration history. The SQLite data stayed in its file. The switched PostgreSQL database initialized from its own migration history.

On 2026-12-04 the CI SQLite settings were checked locally with `?connection_limit=1` on the same SQLite fixture. Prisma reported one connection. The suite passed all 90 applicable tests, including the ten-team capacity race. The five 20-buyer rounds again produced one winner each and took 358–579 ms per round. Afterward the checked-in PostgreSQL schema and migration history were restored with an empty diff.
