# Production release

The tag workflow verifies the tagged commit on both database engines and in Chromium. It builds the production app on a clean PostgreSQL fixture and confirms that the production reference seed populates only cities and sports. Configured releases deploy from `main` to a single Linux host and create a GitHub Release after an external smoke check succeeds.

## One-time host setup

1. Provision PostgreSQL and a Linux web host with Node 22, Git, coreutils, and systemd. Set up public HTTPS through a reverse proxy to `127.0.0.1:3000`. The deploy account owns its release directory and has a persistent systemd user session.
2. Register a dedicated self-hosted GitHub Actions runner for this repository with the `letsplay-production` label. Configure the `production` environment for release tags and restrict access to the host and runner. The production runner handles the deploy job. Hosted runners handle CI and public verification.
3. Configure repository Actions variables `PRODUCTION_URL` for the exact HTTPS origin and `PRODUCTION_RELEASE_ROOT` for the host directory, such as `/opt/letsplay`. Keep `$PRODUCTION_RELEASE_ROOT/shared/.env` readable only by the deploy account. Set `DATABASE_PROVIDER=postgresql`, `DATABASE_URL`, `APP_BASE_URL` equal to the public origin, strong independent JWT and payment secrets, and SMTP settings. Use `HOST=127.0.0.1` and set `TRUST_PROXY` to the actual proxy address. Store production credentials only on the host.
4. Install a systemd user service named `letsplay.service`. Substitute the correct release root and Node path and run `systemctl --user daemon-reload`. Enable the unit if it should start automatically after a host restart.

```ini
[Unit]
Description=LetsPlay
After=network-online.target

[Service]
WorkingDirectory=/opt/letsplay/current
Environment=NODE_ENV=production
ExecStart=/usr/bin/node apps/server/dist/server.js
Restart=on-failure

[Install]
WantedBy=default.target
```

## Release and rollback

1. Confirm the main-branch CI result and back up the production database before schema changes. The release tag must match the root package version.
2. Push the version tag. The workflow builds the exact tag in a new release directory, runs `prisma migrate deploy`, then runs `npm run db:reference` as a separate step. The reference command fills the three cities and six sports by slug. It preserves existing records. The production demo seed guard rejects the demo users, passwords, venues, bookings, and payments.
3. The deploy script switches the `current` symlink and restarts the service. The smoke script checks the exact `/healthz` version, a healthy database, the unauthenticated home and city APIs, and the built SPA. It allows time for a cold start. If activation fails, it restores and restarts the previous build where one exists. The database keeps migrations already applied, so plan forward-compatible migrations and use the backup plan for incompatible schema changes.
4. Record the deploy job link, verified public URL, tag, and timestamp in the release record. Guest browsing works without an account. On a new production database the catalog lists cities and sports. Approved venues and events appear as real inventory is added.

If the production variables are absent, the tag workflow verifies the build and records that deployment was skipped. Pushing a `main` commit runs CI only.

To verify the running release independently, use `npm run smoke -- https://your-production-origin v1.0.0`. For local verification, pass the loopback origin. [Release record](evidence/release.md)
