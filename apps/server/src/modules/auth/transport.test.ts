/** Make public route validation and browser transport policy independently testable. */
import { expect, it } from "vitest";
import { api, getCsrf, origin, uniqueEmail, mutate } from "./auth.test-support";

it("requires a genuine CSRF pair and allowed origin", async () => {
  const client = api();
  const path = "/api/v1/auth/forgot-password";
  const csrf = await getCsrf(client);
  const data = { email: uniqueEmail() };
  await client.post(path).set("Origin", origin).send(data).expect(403);
  await client
    .post(path)
    .set("Origin", origin)
    .set("Cookie", "lp_csrf=forged")
    .set("X-CSRF-Token", "forged")
    .send(data)
    .expect(403);
  await mutate(client, "/auth/forgot-password", csrf, data)
    .set("Origin", "https://untrusted.example")
    .expect(403);
  await mutate(client, "/auth/forgot-password", csrf, data)
    .set("X-CSRF-Token", "invalid")
    .expect(403);
});

it("allows credentialed preflight only for configured origins and emits a CSP", async () => {
  const client = api();
  const preflight = (source: string) =>
    client
      .options("/api/v1/auth/login")
      .set("Origin", source)
      .set("Access-Control-Request-Method", "POST")
      .set("Access-Control-Request-Headers", "X-CSRF-Token");
  const allowed = await preflight(origin).expect(204);
  expect(allowed.headers["access-control-allow-origin"]).toBe(origin);
  expect(allowed.headers["access-control-allow-credentials"]).toBe("true");
  const denied = await preflight("https://untrusted.example");
  expect(denied.headers["access-control-allow-origin"]).toBeUndefined();
  const response = await client.get("/api/v1/auth/csrf");
  expect(response.headers["permissions-policy"]).toContain("camera=()");
  expect(response.headers["content-security-policy"]).toContain(
    "default-src 'self'",
  );
});

it("rate-limits public auth requests before expensive work", async () => {
  const client = api();
  for (let count = 0; count < 30; count++)
    await client.post("/api/v1/auth/login").send({}).expect(400);
  const limited = await client.post("/api/v1/auth/login").send({}).expect(429);
  expect(limited.body.error.code).toBe("RATE_LIMITED");
});

it("rejects anonymous callers and malformed inputs to protected routes", async () => {
  const client = api();
  const id = "01M8RM8Y7H68D6A7CNX2AENSQR";
  for (const path of [
    "/me",
    "/me/permissions",
    "/organizers/application",
    "/admin/organizer-applications/" + id,
  ])
    await client.get("/api/v1" + path).expect(401);
  await client.patch("/api/v1/me").send({ name: "A name" }).expect(401);
  await client
    .post("/api/v1/me/change-password")
    .send({ currentPassword: "old", newPassword: "GoodNewPassword123" })
    .expect(401);
  await client
    .post("/api/v1/organizers/apply")
    .send({ orgName: "Club", message: "Local sports" })
    .expect(401);
  await client
    .patch("/api/v1/admin/organizer-applications/" + id)
    .send({ decision: "approved", note: "" })
    .expect(401);
  await client
    .patch("/api/v1/admin/organizers/" + id + "/limits")
    .send({
      maxVenuesCount: 1,
      maxActiveTournamentsCount: 1,
      maxTeamsPerTournamentCount: 4,
    })
    .expect(401);
  await client.post("/api/v1/auth/logout").send({}).expect(401);
  await client.get("/api/v1/auth/csrf?unexpected=1").expect(400);
  for (const route of [
    "signup",
    "login",
    "refresh",
    "logout",
    "verify-email",
    "forgot-password",
    "reset-password",
  ])
    await client
      .post("/api/v1/auth/" + route)
      .send({ unrecognized: true })
      .expect(400);
  await client.get("/api/v1/admin/organizer-applications/invalid").expect(400);
  const csrf = await getCsrf(client);
  await mutate(client, "/auth/refresh", csrf).expect(401);
});
