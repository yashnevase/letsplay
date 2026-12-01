# Booking race verification

Run with `npm run test:race` against a migrated local database. The harness signs in 20 isolated buyers and uses their cookies and CSRF tokens. Each round races one 60-minute slot on a fresh date. The harness checks database state after all responses and cleans up its fixtures.

PostgreSQL 18.1 and SQLite were tested locally through Prisma 6.19.0.

| Provider | Round | Buyers | 201 | 409 SLOT_TAKEN | Active bookings | Slot rows | Elapsed ms |
|---|---:|---:|---:|---:|---:|---:|---:|
| postgresql | 1 | 20 | 1 | 19 | 1 | 1 | 385 |
| postgresql | 2 | 20 | 1 | 19 | 1 | 1 | 159 |
| postgresql | 3 | 20 | 1 | 19 | 1 | 1 | 156 |
| postgresql | 4 | 20 | 1 | 19 | 1 | 1 | 143 |
| postgresql | 5 | 20 | 1 | 19 | 1 | 1 | 136 |
| sqlite | 1 | 20 | 1 | 19 | 1 | 1 | 13513 |
| sqlite | 2 | 20 | 1 | 19 | 1 | 1 | 19151 |
| sqlite | 3 | 20 | 1 | 19 | 1 | 1 | 13182 |
| sqlite | 4 | 20 | 1 | 19 | 1 | 1 | 13025 |
| sqlite | 5 | 20 | 1 | 19 | 1 | 1 | 13374 |

Elapsed time is a local observation for a single race, including the database assertions.

The integration suites also covered exact expiry, adjacent holds, rollback on partial overlap, concurrent idempotency replay, cancellation cutoff, and concurrent sweepers.
