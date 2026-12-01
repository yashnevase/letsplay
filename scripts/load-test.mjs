#!/usr/bin/env node
// Minimal dependency-free load test: concurrent readers hit the slot grid; reports latency percentiles and error rate.
// Usage: node scripts/load-test.mjs <baseUrl> --resource <uuid> --date 2026-12-05 --users 50 --seconds 20
// Status: written by the kit author, NOT yet run. For heavier tests consider k6 or autocannon, but keep results in docs/evidence/.
const [base, ...rest] = process.argv.slice(2);
if (!base) { console.error('Usage: node scripts/load-test.mjs <baseUrl> --resource <uuid> --date YYYY-MM-DD [--users 50] [--seconds 20]'); process.exit(2); }
const opt = {};
for (let i = 0; i < rest.length; i += 2) opt[rest[i].replace(/^--/, '')] = rest[i + 1];
const users = Number(opt.users ?? 50), seconds = Number(opt.seconds ?? 20);
const path = opt.resource && opt.date ? `/api/v1/resources/${opt.resource}/slots?date=${opt.date}` : '/healthz';
const url = base.replace(/\/$/, '') + path;

const lat = []; let errors = 0, total = 0;
const stopAt = Date.now() + seconds * 1000;

async function worker() {
  while (Date.now() < stopAt) {
    const t = performance.now();
    try {
      const r = await fetch(url);
      await r.arrayBuffer();
      if (!r.ok) errors++;
    } catch { errors++; }
    lat.push(performance.now() - t); total++;
  }
}
await Promise.all(Array.from({ length: users }, worker));

lat.sort((a, b) => a - b);
const q = (p) => lat[Math.min(lat.length - 1, Math.floor((p / 100) * lat.length))]?.toFixed(1);
const result = {
  url, users, seconds, requests: total, rps: +(total / seconds).toFixed(1),
  errors, error_rate: +(errors / Math.max(1, total)).toFixed(4),
  p50_ms: q(50), p95_ms: q(95), p99_ms: q(99), max_ms: lat.at(-1)?.toFixed(1),
  measured_at: new Date().toISOString(),
};
console.log(JSON.stringify(result, null, 2));
