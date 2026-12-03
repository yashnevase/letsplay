/** Distinguish denied requests from the latency of successful reads. */
import { execFile } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { promisify } from "node:util";
import { expect, it } from "vitest";

it("targets the selected endpoint and counts throttled responses separately", async () => {
  let calls = 0;
  const server = createServer((req, res) => {
    res.statusCode = req.url !== "/api/v1/home" ? 404 : calls++ % 2 ? 429 : 200;
    res.end();
  });
  const listening = once(server, "listening");
  server.listen(0, "127.0.0.1");
  await listening;
  try {
    const address = server.address();
    if (!address || typeof address === "string")
      throw new Error("Missing port");
    const { stdout } = await promisify(execFile)(process.execPath, [
      "scripts/load-test.mjs",
      `http://127.0.0.1:${address.port}`,
      "--path",
      "/api/v1/home",
      "--users",
      "2",
      "--seconds",
      "0.5",
      "--rps",
      "8",
    ]);
    const result = JSON.parse(stdout);
    expect(result.url).toContain("/api/v1/home");
    expect(result.offered_rps).toBe(8);
    expect(result.status_counts).toEqual({ 200: 2, 429: 2 });
    expect(result.success_latency_ms.samples).toBe(result.status_counts[200]);
    expect(result.success_latency_ms.p95).toBeGreaterThanOrEqual(0);
    expect(result.errors).toBe(result.status_counts[429]);
  } finally {
    server.close();
  }
});
