#!/usr/bin/env node
/** Measure successful local fixture reads independently of throttling and failures. */
import { parseArgs } from "node:util";
import { setTimeout as wait } from "node:timers/promises";

const {
  positionals: [base],
  values,
} = parseArgs({
  allowPositionals: true,
  options: {
    path: { type: "string" },
    resource: { type: "string" },
    date: { type: "string" },
    users: { type: "string", default: "50" },
    seconds: { type: "string", default: "20" },
    rps: { type: "string" },
  },
});
const users = Number(values.users);
const seconds = Number(values.seconds);
const offeredRps = values.rps === undefined ? null : Number(values.rps);
const invalidRate =
  offeredRps !== null && (!Number.isFinite(offeredRps) || offeredRps <= 0);
if (
  !base ||
  !Number.isSafeInteger(users) ||
  users < 1 ||
  !Number.isFinite(seconds) ||
  seconds <= 0 ||
  invalidRate
) {
  console.error(
    "Usage: node scripts/load-test.mjs <baseUrl> [--path /api/v1/home | --resource <id> --date YYYY-MM-DD] [--users 50] [--seconds 20] [--rps rate]",
  );
  process.exit(2);
}
const origin = new URL(base);
const path =
  values.path ??
  (values.resource && values.date
    ? `/api/v1/resources/${encodeURIComponent(values.resource)}/slots?${new URLSearchParams({ date: values.date })}`
    : "/healthz");
const url = new URL(path, origin);
if (url.origin !== origin.origin || !["http:", "https:"].includes(url.protocol))
  throw new Error("Expected a same-origin HTTP endpoint");

const samples = [];
const statusCounts = {};
let requests = 0;
let networkErrors = 0;
let rateLimit = null;
const startAt = performance.now();
const stopAt = startAt + seconds * 1000;
let scheduled = 0;

async function nextRequest() {
  if (performance.now() >= stopAt) return false;
  if (offeredRps === null) return true;
  const due = startAt + (scheduled++ * 1000) / offeredRps;
  if (due >= stopAt) return false;
  const delay = due - performance.now();
  if (delay > 0) await wait(delay);
  return true;
}

async function worker() {
  while (await nextRequest()) {
    const started = performance.now();
    requests++;
    try {
      const response = await fetch(url, {
        redirect: "manual",
        signal: AbortSignal.timeout(10_000),
      });
      statusCounts[response.status] = (statusCounts[response.status] ?? 0) + 1;
      rateLimit ??= response.headers.get("ratelimit-policy");
      await response.arrayBuffer();
      if (response.ok) samples.push(performance.now() - started);
    } catch {
      networkErrors++;
    }
  }
}

await Promise.all(Array.from({ length: users }, worker));
samples.sort((a, b) => a - b);
const percentile = (fraction) => {
  const sample = samples[Math.ceil(fraction * samples.length) - 1];
  return sample === undefined ? null : Number(sample.toFixed(1));
};
const errors = requests - samples.length;
console.log(
  JSON.stringify(
    {
      url: url.href,
      users,
      seconds,
      offered_rps: offeredRps,
      requests,
      rps: Number((requests / seconds).toFixed(1)),
      status_counts: statusCounts,
      network_errors: networkErrors,
      rate_limit_policy: rateLimit,
      errors,
      error_rate: Number((errors / Math.max(1, requests)).toFixed(4)),
      success_latency_ms: {
        samples: samples.length,
        p50: percentile(0.5),
        p95: percentile(0.95),
        p99: percentile(0.99),
        max: percentile(1),
      },
      measured_at: new Date().toISOString(),
    },
    null,
    2,
  ),
);
