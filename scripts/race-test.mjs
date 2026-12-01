#!/usr/bin/env node
/** Race 20 independent authenticated buyers through the real HTTP app in each of five rounds. */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import app from "../apps/server/src/app.ts";
import raceFixtures from "../apps/server/prisma/race-fixtures.ts";

const { createApp } = app;
const { createRaceFixtures, disconnectRaceDatabase, raceEnvironment } =
  raceFixtures.default;
const { origin, provider } = raceEnvironment;
const buyersPerRound = 20;
const rounds = 5;

async function withHttpApp(work) {
  const server = createServer(createApp());
  try {
    const listening = once(server, "listening");
    server.listen(0, "127.0.0.1");
    await listening;
    return await work(`http://127.0.0.1:${server.address().port}/api/v1`);
  } finally {
    if (server.listening)
      await new Promise((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
  }
}

function cookies(response) {
  return new Map(
    response.headers.getSetCookie().map((header) => {
      const pair = header.split(";")[0];
      const separator = pair.indexOf("=");
      return [pair.slice(0, separator), pair.slice(separator + 1)];
    }),
  );
}

function cookieHeaders(jar) {
  return {
    origin,
    "content-type": "application/json",
    "x-csrf-token": jar.get("lp_csrf"),
    cookie: [...jar].map(([name, value]) => `${name}=${value}`).join("; "),
  };
}

async function loginBuyers(base, buyers) {
  const sessions = [];
  for (const buyer of buyers) {
    const bootstrap = await fetch(base + "/auth/csrf");
    assert.equal(bootstrap.status, 200);
    const csrf = cookies(bootstrap);
    await bootstrap.json();
    assert.ok(csrf.has("lp_csrf"));
    const login = await fetch(base + "/auth/login", {
      method: "POST",
      headers: cookieHeaders(csrf),
      body: JSON.stringify(buyer),
    });
    assert.equal(login.status, 200, "Each race buyer must log in");
    const session = cookies(login);
    await login.json();
    assert.ok(session.has("lp_at") && session.has("lp_csrf"));
    sessions.push(session);
  }
  return sessions;
}

async function runRound(base, fixture, sessions, round) {
  const input = fixture.input(round);
  const start = performance.now();
  const results = await Promise.all(
    sessions.map(async (jar) => {
      const response = await fetch(base + "/bookings/hold", {
        method: "POST",
        headers: { ...cookieHeaders(jar), "Idempotency-Key": randomUUID() },
        body: JSON.stringify(input),
        signal: AbortSignal.timeout(60_000),
      });
      const body = await response.json();
      return {
        status: response.status,
        code: body.error?.code,
        id: body.data?.id,
      };
    }),
  );

  const winners = results.filter((result) => result.status === 201);
  const conflicts = results.filter(
    (result) => result.status === 409 && result.code === "SLOT_TAKEN",
  );
  const stored = await fixture.inspect(input.startsAt, input.endsAt);
  const summary = {
    provider,
    round,
    buyers: sessions.length,
    created: winners.length,
    slotTaken: conflicts.length,
    activeBookings: stored.bookings.length,
    slotRows: stored.slots.length,
    elapsedMs: Math.round(performance.now() - start),
  };
  console.log(JSON.stringify(summary));
  const breakdown = results
    .map(({ status, code }) => `${status}${code ? ":" + code : ""}`)
    .join(", ");
  assert.equal(winners.length, 1, breakdown);
  assert.equal(conflicts.length, buyersPerRound - 1, breakdown);
  assert.deepEqual(stored.bookings, [{ id: winners[0].id }]);
  assert.deepEqual(stored.slots, [{ bookingId: winners[0].id }]);
}

try {
  const fixture = await createRaceFixtures(buyersPerRound);
  try {
    const sessions = await withHttpApp((base) =>
      loginBuyers(base, fixture.buyers),
    );
    // A fresh HTTP instance gives each round its own request rate budget while retaining real sessions.
    for (let round = 1; round <= rounds; round += 1) {
      await withHttpApp((base) => runRound(base, fixture, sessions, round));
    }
    console.log(
      `PASS: ${provider} completed ${rounds} rounds with one winner per slot`,
    );
  } finally {
    await fixture.cleanup();
  }
} finally {
  await disconnectRaceDatabase();
}
