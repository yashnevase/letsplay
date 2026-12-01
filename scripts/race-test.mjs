#!/usr/bin/env node
// Race test: N parallel buyers try to hold the SAME slot. Expect exactly one 201 and N-1 x 409.
// Usage: BASE_URL=http://localhost:3000 RESOURCE_ID=<uuid> START=2026-12-05T12:30:00Z END=2026-12-05T13:30:00Z \
//        COOKIES_FILE=cookies.json N=20 node scripts/race-test.mjs
// COOKIES_FILE: JSON array of cookie header strings (one per test user, must contain lp_at and lp_csrf) — log in seeded users first.
// Status: written by the kit author, NOT yet run against the app. Codex must adapt endpoint/body shape to the implemented API.
import { readFileSync } from 'node:fs';

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const N = Number(process.env.N ?? 20);
const { RESOURCE_ID, START, END, COOKIES_FILE } = process.env;
if (!RESOURCE_ID || !START || !END || !COOKIES_FILE) {
  console.error('Set RESOURCE_ID, START, END, COOKIES_FILE');
  process.exit(2);
}
const cookies = JSON.parse(readFileSync(COOKIES_FILE, 'utf8'));
if (cookies.length < N) {
  console.error(`Need ${N} cookies, got ${cookies.length}`);
  process.exit(2);
}

const attempt = (i) =>
  fetch(`${BASE}/api/v1/bookings/hold`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie: cookies[i], 'x-csrf-token': (/lp_csrf=([^;]+)/.exec(cookies[i]) ?? [])[1] ?? '', origin: BASE, 'idempotency-key': `race-${Date.now()}-${i}` },
    body: JSON.stringify({ resourceId: RESOURCE_ID, startsAt: START, endsAt: END }),
  }).then((r) => r.status);

const t0 = performance.now();
const statuses = await Promise.all(Array.from({ length: N }, (_, i) => attempt(i)));
const ms = Math.round(performance.now() - t0);
const count = (s) => statuses.filter((x) => x === s).length;
const ok = count(201), conflict = count(409), other = N - ok - conflict;

console.log(JSON.stringify({ N, created_201: ok, conflict_409: conflict, other, ms }, null, 2));
if (ok !== 1 || other !== 0) {
  console.error('FAIL: expected exactly one 201 and the rest 409');
  process.exit(1);
}
console.log('PASS: exactly one winner');
