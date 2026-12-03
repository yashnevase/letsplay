#!/usr/bin/env node
/** Measure successful local fixture reads independently of throttling and failures. */
import { parseArgs } from "node:util";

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
  },
});
const users = Number(values.users);
const seconds = Number(values.seconds);
if (
  !base ||
  !Number.isSafeInteger(users) ||
  users < 1 ||
  !Number.isFinite(seconds) ||
  seconds <= 0
) {
  console.error(
    "Usage: node scripts/load-test.mjs <baseUrl> [--path /api/v1/home | --resource <id> --date YYYY-MM-DD] [--users 50] [--seconds 20]",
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
const stopAt = performance.now() + seconds * 1000;

async function worker() {
  while (performance.now() < stopAt) {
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
