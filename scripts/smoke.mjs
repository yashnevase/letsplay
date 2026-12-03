/** Probe the deployed build and guest catalog with bounded cold-start retries. */
import { setTimeout as wait } from "node:timers/promises";
import { parseArgs } from "node:util";

const {
  positionals: [address, tag],
  values,
} = parseArgs({
  allowPositionals: true,
  options: { attempts: { type: "string", default: "8" } },
});
const attempts = Number(values.attempts);
const base = address && new URL(address);
if (
  !base ||
  !tag ||
  !/^v?\d+\.\d+\.\d+$/.test(tag) ||
  !Number.isSafeInteger(attempts) ||
  attempts < 1 ||
  attempts > 30
) {
  console.error("Usage: npm run smoke -- <origin> <version> [--attempts 1-30]");
  process.exit(2);
}
if (
  !(
    base.protocol === "https:" ||
    (base.protocol === "http:" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname))
  ) ||
  base.href !== base.origin + "/"
)
  throw new Error("Expected an HTTPS origin or local HTTP origin");
const expected = tag.replace(/^v/, "");

async function get(path) {
  const response = await fetch(new URL(path, base), {
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`${path} returned HTTP ${response.status}`);
  return response;
}

async function appData(path) {
  const response = await get(path);
  const body = await response.json();
  if (body.success !== true)
    throw new Error(`${path} returned no success envelope`);
  return body.data;
}

async function verifyHealth() {
  const health = await appData("/healthz");
  if (
    health?.status !== "ok" ||
    health.db !== "up" ||
    health.version !== expected
  )
    throw new Error(`/healthz did not report a healthy ${expected} build`);
}

async function smoke() {
  await verifyHealth();
  const home = await appData("/api/v1/home");
  if (!Array.isArray(home?.trendingVenues))
    throw new Error("Guest home did not return its venue rail");
  const cities = await appData("/api/v1/cities");
  if (!Array.isArray(cities) || cities.length < 1)
    throw new Error("Guest catalog did not return city reference data");
  const html = await (await get("/")).text();
  if (!html.includes('id="root"') || !html.includes("/assets/"))
    throw new Error("Home did not return the built SPA");
}

for (let attempt = 1; attempt <= attempts; attempt++) {
  try {
    await smoke();
    console.log(
      `Smoke passed for ${expected} at ${base.origin} (health, guest home, cities, SPA).`,
    );
    break;
  } catch (error) {
    console.error(`Smoke attempt ${attempt}/${attempts}: ${error.message}`);
    if (attempt === attempts) process.exitCode = 1;
    else await wait(5_000);
  }
}
