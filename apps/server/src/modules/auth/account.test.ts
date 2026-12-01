/** Verify single-use mail links and ownership of account data. */
import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "../../lib/prisma";
import {
  api,
  getCsrf,
  login,
  mailedToken,
  mutate,
  nextPassword,
  password,
  requiresDatabase,
  uniqueEmail,
} from "./auth.test-support";

afterAll(() => prisma.$disconnect());

describe.runIf(requiresDatabase)("account and email tokens", () => {
  it("signs up without enumeration, verifies once, and resets all sessions", async () => {
    const client = api();
    const email = uniqueEmail();
    let csrf = await getCsrf(client);
    const signup = { email, name: "New Player", password };
    const created = await mutate(client, "/auth/signup", csrf, signup).expect(
      200,
    );
    const duplicate = await mutate(client, "/auth/signup", csrf, signup).expect(
      200,
    );
    expect(duplicate.body).toEqual(created.body);
    expect(
      await prisma.emailOutbox.count({
        where: { to: email, template: "verify_email" },
      }),
    ).toBe(1);
    const attacker = api();
    const attackerCsrf = await getCsrf(attacker);
    await mutate(attacker, "/auth/login", attackerCsrf, {
      email,
      password,
    }).expect(401);
    const token = await mailedToken(email, "verify_email");
    await mutate(client, "/auth/verify-email", csrf, { token }).expect(400);
    const ownerPassword = "Mailbox-Owner-Password3";
    const verify = { token, password: ownerPassword };
    await mutate(client, "/auth/verify-email", csrf, verify).expect(200);
    await mutate(client, "/auth/verify-email", csrf, verify).expect(400);

    await mutate(attacker, "/auth/login", attackerCsrf, {
      email,
      password,
    }).expect(401);
    const { cookies } = await login(client, email, ownerPassword);
    csrf = cookies;
    const profile = await client
      .get("/api/v1/me")
      .set("Cookie", "lp_at=" + cookies.lp_at)
      .expect(200);
    expect(profile.body.data.isEmailVerified).toBe(true);
    expect(profile.body.data).not.toHaveProperty("passwordHash");
    await mutate(
      client,
      "/me",
      cookies,
      { name: "Updated Player" },
      "patch",
    ).expect(200);
    await mutate(
      client,
      "/me",
      cookies,
      { role: "super_admin" },
      "patch",
    ).expect(400);
    await client
      .get("/api/v1/me/permissions")
      .set("Cookie", "lp_at=" + cookies.lp_at)
      .expect(200);

    const recovery = api();
    const request = await mutate(recovery, "/auth/forgot-password", csrf, {
      email,
    }).expect(200);
    const unknown = await mutate(recovery, "/auth/forgot-password", csrf, {
      email: uniqueEmail(),
    }).expect(200);
    expect(unknown.body).toEqual(request.body);
    const reset = {
      token: await mailedToken(email, "reset_password"),
      password: nextPassword,
    };
    await mutate(recovery, "/auth/forgot-password", csrf, { email }).expect(
      200,
    );
    expect(
      await prisma.emailOutbox.count({
        where: { to: email, template: "reset_password" },
      }),
    ).toBe(1);
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    await prisma.userToken.updateMany({
      where: { userId: user.id, kind: "reset_password" },
      data: { createdAt: new Date(0) },
    });
    await mutate(recovery, "/auth/forgot-password", csrf, { email }).expect(
      200,
    );
    const second = await mailedToken(email, "reset_password");
    expect(second).not.toBe(reset.token);
    await mutate(recovery, "/auth/reset-password", csrf, reset).expect(200);
    await mutate(recovery, "/auth/reset-password", csrf, reset).expect(400);
    await mutate(recovery, "/auth/refresh", cookies).expect(401);
    await mutate(recovery, "/auth/reset-password", csrf, {
      token: second,
      password: nextPassword,
    }).expect(400);
    await login(api(), email, nextPassword);
  });
});
