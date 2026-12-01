/** Keep short-lived claims minimal and validate algorithms and purpose on read. */
import jwt from "jsonwebtoken";
import { z } from "zod";
import { env } from "../config/env";

const issuer = "letsplay";
const audience = "letsplay-api";
const claims = z.object({
  sub: z.string(),
  role: z.string(),
  version: z.number().int(),
  family: z.string(),
});

export function signAccess(
  user: { id: string; role: string; tokenVersion: number },
  family: string,
) {
  return jwt.sign(
    { sub: user.id, role: user.role, version: user.tokenVersion, family },
    env.JWT_ACCESS_SECRET,
    {
      algorithm: "HS256",
      expiresIn: env.JWT_ACCESS_TTL_MINUTES * 60,
      issuer,
      audience,
      keyid: "v1",
    },
  );
}

export function readAccess(token: unknown) {
  if (typeof token !== "string") return undefined;
  try {
    return claims.parse(
      jwt.verify(token, env.JWT_ACCESS_SECRET, {
        algorithms: ["HS256"],
        issuer,
        audience,
      }),
    );
  } catch {
    return undefined;
  }
}
