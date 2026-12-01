/** Exercise family rotation, logout and password changes through HTTP. */
import { afterAll, describe, expect, it } from "vitest";
import { env } from "../../config/env";
import { prisma } from "../../lib/prisma";
import { tokenHash } from "../../lib/credentials";
import {
  api,
  createUser,
  login,
  mutate,
  nextPassword,
  password,
  requiresDatabase,
  sessionCookies,
  uniqueEmail,
} from "./auth.test-support";

afterAll(() => prisma.$disconnect());

describe.runIf(requiresDatabase)("database sessions", () => {
  it("uses the expected cookie flags and revokes the entire family on reuse", async () => {
    const client = api();
    const { email } = await createUser(uniqueEmail());
    const { response, cookies } = await login(client, email);
    const all = response.headers["set-cookie"] as unknown as string[];
    for (const cookie of all) expect(cookie).toContain("SameSite=Lax");
    const access = all.find((value) => value.startsWith("lp_at="));
    const refresh = all.find((value) => value.startsWith("lp_rt="));
    const csrf = all.find((value) => value.startsWith("lp_csrf="));
    expect(access).toContain("HttpOnly");
    expect(refresh).toContain("Path=/api/v1/auth");
    expect(refresh).toContain("HttpOnly");
    expect(csrf).not.toContain("HttpOnly");
    if (env.COOKIE_SECURE)
      for (const cookie of all) expect(cookie).toContain("Secure");

    const original = await prisma.refreshToken.findUniqueOrThrow({
      where: { tokenHash: tokenHash(cookies.lp_rt ?? "") },
    });
    expect(original.tokenHash).not.toBe(cookies.lp_rt);
    const result = await mutate(client, "/auth/refresh", cookies).expect(200);
    const replacement = { ...cookies, ...sessionCookies(result) };
    expect(sessionCookies(result).lp_rt).not.toBe(cookies.lp_rt);
    await client
      .get("/api/v1/me")
      .set("Cookie", "lp_at=" + replacement.lp_at)
      .expect(200);
    const replay = await mutate(client, "/auth/refresh", cookies).expect(401);
    expect(replay.body.error.code).toBe("TOKEN_REUSED");
    await mutate(client, "/auth/refresh", replacement).expect(401);
    await client
      .get("/api/v1/me")
      .set("Cookie", "lp_at=" + replacement.lp_at)
      .expect(401);
  });

  it("keeps the current family on password change, then ends it on logout", async () => {
    const client = api();
    const { email } = await createUser(uniqueEmail());
    const { cookies } = await login(client, email);
    const { cookies: other } = await login(client, email);
    const changed = await mutate(client, "/me/change-password", cookies, {
      currentPassword: password,
      newPassword: nextPassword,
    }).expect(200);
    const current = { ...cookies, ...sessionCookies(changed) };
    await mutate(client, "/auth/refresh", other).expect(401);
    await client
      .get("/api/v1/me")
      .set("Cookie", "lp_at=" + current.lp_at)
      .expect(200);
    await mutate(client, "/auth/logout", current).expect(200);
    await mutate(client, "/auth/refresh", current).expect(401);
    await client
      .get("/api/v1/me")
      .set("Cookie", "lp_at=" + current.lp_at)
      .expect(401);
  });

  it("backs off repeated bad passwords without distinguishing unknown identities", async () => {
    const client = api();
    const csrf = (await login(client, (await createUser(uniqueEmail())).email))
      .cookies;
    const input = { email: uniqueEmail(), password };
    for (let index = 0; index < 3; index++)
      await mutate(client, "/auth/login", csrf, input).expect(401);
    await mutate(client, "/auth/login", csrf, input).expect(429);
  });
});
