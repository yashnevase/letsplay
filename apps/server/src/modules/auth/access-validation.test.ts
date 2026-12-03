/** Verify expiry and signature checks without relying on a mocked auth boundary. */
import jwt from "jsonwebtoken";
import { expect, it } from "vitest";
import { env } from "../../config/env";
import { readAccess } from "../../lib/access-token";
import { prisma } from "../../lib/prisma";
import {
  api,
  createUser,
  login,
  requiresDatabase,
  uniqueEmail,
} from "./auth.test-support";

it.runIf(requiresDatabase)(
  "rejects expired and differently signed access tokens while their session is active",
  async () => {
    const client = api();
    const user = await createUser(uniqueEmail());
    try {
      const { cookies } = await login(client, user.email);
      const token = cookies.lp_at;
      const claims = readAccess(token);
      expect(claims).toBeDefined();
      const readProfile = (access: string) =>
        client.get("/api/v1/me").set("Cookie", "lp_at=" + access);
      await readProfile(token ?? "").expect(200);
      const sign = (secret: string, expiresIn: number) =>
        jwt.sign({ ...claims }, secret, {
          algorithm: "HS256",
          expiresIn,
          issuer: "letsplay",
          audience: "letsplay-api",
        });
      await readProfile(sign(env.JWT_ACCESS_SECRET, -60)).expect(401);
      await readProfile(sign("fixture-only-different-secret", 60)).expect(401);
      await readProfile(token ?? "").expect(200);
    } finally {
      await prisma.refreshToken.deleteMany({ where: { userId: user.id } });
      await prisma.user.delete({ where: { id: user.id } });
    }
  },
);
