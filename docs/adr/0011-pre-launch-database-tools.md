# ADR 0011 — Pre-launch database tools and demo seeding

- Status accepted
- Date 2026-12-01
- Amends [ADR 0007](0007-prisma-behind-repositories.md)

Keep one active Prisma schema and one active migration history. In development or test, `db:switch` rebuilds the client after activating the selected provider. With an initial baseline it generates SQL for that provider. After the first forward migration it requires an archived provider history with the same migration names so applied migration hashes stay valid. `db:setup` applies the active migration history. Moving existing data requires a separate migration.

Use the `argon2` package to hash the demo passwords with Argon2id. Automated demo seeding and destructive resets target local development databases only. Production setup runs migrations and skips demo data.

The default remains PostgreSQL. SQLite is verified for the zero-install demo. MySQL SQL generation is verified. Live compatibility still needs database-level tests, including text lengths and collation differences. Existing installations need a planned data migration and verification before changing engines.
