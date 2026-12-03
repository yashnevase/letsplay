/** Exercise the real HTTP path and isolate the database only for policy failure cases. */
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../../app";
import { createHealthController } from "./controller";
import { healthRoutes } from "./routes";
import { createHealthService } from "./service";

const appWithProbe = (ping: () => Promise<void>) =>
  createApp(healthRoutes(createHealthController(createHealthService(ping))));

describe("foundation HTTP", () => {
  const app = appWithProbe(async () => {});

  it("serves public health and readiness envelopes with request ids", async () => {
    const health = await request(app).get("/healthz").expect(200);
    expect(health.headers["x-request-id"]).toMatch(/^[0-9A-Z]{26}$/);
    expect(health.body.data).toMatchObject({
      status: "ok",
      db: "up",
      version: "1.0.0",
    });
    await request(app).get("/readyz").expect(200);
    await request(app).get("/healthz?unexpected=1").expect(400);
  });

  it("reports an unavailable database without leaking details", async () => {
    const down = appWithProbe(async () => {
      throw new Error("private connection string");
    });
    const response = await request(down).get("/readyz").expect(503);
    expect(response.body.error).toMatchObject({
      code: "UNAVAILABLE",
      requestId: response.headers["x-request-id"],
    });
    expect(response.text).not.toContain("private connection string");
  });

  it("keeps missing API routes out of the SPA fallback", async () => {
    await request(app)
      .get("/api/v1/missing")
      .set("Accept", "text/html")
      .expect(404);
    await request(app).get("/missing.js").expect(404);
  });

  it("accepts bounded anonymous browser reports and rejects unsanitized fields", async () => {
    const report = {
      kind: "render",
      name: "TypeError",
      stack: ["index.js:5:2"],
      route: "home",
      browser: "chromium",
    };
    await request(app).post("/api/v1/client-errors").send(report).expect(202);
    await request(app)
      .post("/api/v1/client-errors")
      .send({ ...report, message: "private" })
      .expect(400);
    await request(app)
      .post("/api/v1/client-errors")
      .type("json")
      .send("{")
      .expect(400);
  });
});
