# LetsPlay

LetsPlay helps players find courts, book slots, and join tournaments. Guests can browse venues, fixtures, and available slots before creating an account.

## Guest access

The live guest URL is pending production provisioning. Published release notes include the verified guest URL when a deployment passes its smoke checks. Sign-up is only needed to take actions such as booking or joining a tournament. [GitHub releases](https://github.com/yashnevase/letsplay/releases)

On hosts that sleep after idle periods, the first page load can take longer while the service starts. Wait for `/healthz` to report `db: up`, then reload the guest page.

## Run locally

1. Install Node 22 and run `npm ci`.
2. Copy `.env.example` to `.env`.
3. Start PostgreSQL and Mailpit with `docker compose up -d`, then run `npm run db:setup`.
4. Run `npm run dev`. The web app listens on port 5173 and proxies API requests to port 3000. Mailpit's inbox is on port 8025.

The API writes structured logs to stdout. Dev also mirrors them to `logs/dev.log`, retaining one rotated file. Use the `X-Request-Id` response header to find a request in the logs.

## Account API and development mail

Fetch `GET /api/v1/auth/csrf` before a browser write. Send the returned token in `X-CSRF-Token` with cookies and use an allowed origin. Signup queues a verification link. The mailbox owner chooses the active password on that screen. Mailpit receives development mail on SMTP port 1025, and the inbox is on port 8025.

Set `APP_BASE_URL` to the public web origin. Production requires HTTPS and a private `JWT_ACCESS_SECRET`. If a reverse proxy fronts the API, list its exact addresses in `TRUST_PROXY` so rate limits can distinguish client IPs.

## Test checkout

Choose a future slot on a court page and sign in. Checkout can simulate a success or failure without payment details. The confirmation code appears on success, and the email is queued for Mailpit in development. A payment after expiry is automatically test-refunded. The only shipped provider is `mock`. Set a private `PAYMENT_WEBHOOK_SECRET` of at least 32 characters for production.

## Verify the foundation

Run `npm run typecheck`, `npm run lint`, `npm run check:unused`, `npm test`, and `npm run build`. For the browser smoke test, run `npx playwright install chromium` and `npm run test:e2e` after the build. CI runs an extra database connectivity test with PostgreSQL and SQLite.

`npm start` serves the built SPA and API from one process. `/healthz` reports version, uptime, and database connectivity. `/readyz` returns 503 when the database is unavailable. Run `npm run test:race` against a migrated local development or test database. The command starts its own loopback HTTP app, logs in 20 isolated buyers, checks five races and their database rows, and cleans up the fixtures.

## Set up a database

With the repository's default PostgreSQL configuration, copy `.env.example` to `.env`, start the database, and run `npm run db:setup` before `npm run dev`. Setup applies the active migrations and seeds demo data locally. Run `npm run db:studio` to inspect the active database. `npm run db:reset` wipes and reseeds the configured local database when `NODE_ENV` is explicitly `development` or `test`.

For an empty SQLite demo database, run `npm run db:switch -- sqlite`, set `DATABASE_PROVIDER=sqlite` and `DATABASE_URL=file:./dev.db` in `.env`, then run `npm run db:setup`. The file path is relative to `apps/server/prisma`. Before production, switch back with `npm run db:switch -- postgresql` and update both env values. The switch also accepts `mysql`. It activates the matching migration history and rebuilds the client. `db:setup` applies migrations to the selected database. PostgreSQL and SQLite are integration-tested. MySQL has schema and SQL-generation coverage.

Run `npm run demo:scheduler` to generate 120 round-robin fixtures, complete two rounds, close Court 2, and record the repair in [scheduler-demo.txt](docs/evidence/scheduler-demo.txt).

The production release runs `prisma migrate deploy`. Initialize the city and sport catalog separately with `npm run db:reference`. The command is safe to repeat and creates no user, venue, or transaction fixtures. `db:setup` in production migrates the database. To run migrations on a remote development database, set `SEED_DEMO=false`. A provider change after launch requires a planned data migration. [Production release runbook](docs/13-RELEASE.md)

### Local demo accounts

Use `super@letsplay.test`, `admin@letsplay.test`, `meera@letsplay.test`, `kabir@letsplay.test`, `aarav@letsplay.test`, `isha@letsplay.test`, or `dev@letsplay.test` with password `LetsPlayDemo!2026`. These fixtures share a local placeholder court illustration.

See the [documentation index](docs/INDEX.md) for the product scope and engineering workflow.
