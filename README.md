# LetsPlay

LetsPlay is a sports booking and tournament platform. The foundation phase ships the web shell, API infrastructure, and database connectivity probes.

## Run locally

1. Install Node 22 and run `npm ci`.
2. Copy `.env.example` to `.env`.
3. Start PostgreSQL and Mailpit with `docker compose up -d`.
4. Run `npm run dev`. The web app listens on port 5173 and proxies API requests to port 3000. Mailpit's inbox is on port 8025.

The API writes structured logs to stdout. Dev also mirrors them to `logs/dev.log`, retaining one rotated file. Use the `X-Request-Id` response header to find a request in the logs.

## Verify the foundation

Run `npm run typecheck`, `npm run lint`, `npm run check:unused`, `npm test`, and `npm run build`. For the browser smoke test, run `npx playwright install chromium` and `npm run test:e2e` after the build. CI runs an extra database connectivity test with PostgreSQL and SQLite.

`npm start` serves the built SPA and API from one process. `/healthz` reports version, uptime, and database connectivity. `/readyz` returns 503 when the database is unavailable. `npm run db:studio` opens Prisma Studio against the default PostgreSQL schema. Run `npm run generate` after changing the database provider. Setup, reset, and schema switching are stubs until the baseline migration. The booking race script requires the booking API.

See the [documentation index](docs/INDEX.md) for the product scope and engineering workflow.
