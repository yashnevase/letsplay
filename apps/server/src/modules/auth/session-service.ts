/** Serialize family changes with account mutations to close replay and password races. */
import { isRole } from "@letsplay/shared";
import { env } from "../../config/env";
import { DAY } from "../../constants/auth";
import { AppError } from "../../lib/app-error";
import { opaqueToken, tokenHash, verifyPassword } from "../../lib/credentials";
import { createId } from "../../lib/ids";
import { unitOfWork } from "../../lib/prisma";
import { loginBackoff } from "./backoff";
import { authRepository } from "./repository";

const repo = authRepository();
const transact = unitOfWork(authRepository);
const invalid = () =>
  new AppError("UNAUTHENTICATED", 401, "Invalid credentials or session");

export async function loginSession(
  email: string,
  password: string,
  client: string,
) {
  const backoff = loginBackoff(email, client);
  backoff.check();
  const candidate = await repo.userByEmail(email);
  const valid = await verifyPassword(candidate?.passwordHash, password);
  if (
    !valid ||
    !candidate?.isEmailVerified ||
    candidate.disabledAt ||
    candidate.deletedAt
  ) {
    backoff.fail();
    throw invalid();
  }
  const session = await transact(async (tx) => {
    if (!(await tx.lockUser(candidate.id)).count) throw invalid();
    const user = await tx.userById(candidate.id);
    if (
      !user ||
      user.passwordHash !== candidate.passwordHash ||
      user.tokenVersion !== candidate.tokenVersion
    )
      throw invalid();
    const family = createId();
    const token = opaqueToken();
    const expiresAt = new Date(Date.now() + env.REFRESH_TTL_DAYS * DAY);
    await tx.createRefresh({
      userId: user.id,
      familyId: family,
      tokenHash: tokenHash(token),
      expiresAt,
    });
    return { user, family, token, expiresAt };
  });
  backoff.clear();
  return session;
}

export async function refreshSession(presented: unknown) {
  if (typeof presented !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(presented))
    throw invalid();
  const hash = tokenHash(presented);
  const candidate = await repo.refreshByHash(hash);
  if (!candidate) throw invalid();
  const result = await transact(async (tx) => {
    if (!(await tx.lockUser(candidate.userId)).count) return;
    const current = await tx.refreshByHash(hash);
    const now = new Date();
    if (!current || current.expiresAt <= now) return;
    if (current.replacedById) {
      await tx.revokeFamily(current.userId, current.familyId, now);
      return "reused" as const;
    }
    if (current.revokedAt) return;
    const user = await tx.userById(current.userId);
    if (!user?.isEmailVerified) return;
    const token = opaqueToken();
    const replacement = await tx.createRefresh({
      userId: user.id,
      familyId: current.familyId,
      tokenHash: tokenHash(token),
      expiresAt: current.expiresAt,
    });
    await tx.rotateRefresh(current.id, replacement.id, now);
    return {
      user,
      token,
      family: current.familyId,
      expiresAt: current.expiresAt,
    };
  });
  if (result === "reused")
    throw new AppError("TOKEN_REUSED", 401, "Session refresh token was reused");
  if (!result) throw invalid();
  return result;
}

export async function authenticateSession(claims: {
  sub: string;
  version: number;
  role: string;
  family: string;
}) {
  const user = await repo.activeSession(
    claims.sub,
    claims.family,
    claims.version,
    new Date(),
  );
  if (!user || user.role !== claims.role || !isRole(user.role)) throw invalid();
  return { ...user, role: user.role, family: claims.family };
}

export async function logoutSession(userId: string, family: string) {
  await transact(async (tx) => {
    await tx.lockUser(userId);
    await tx.revokeFamily(userId, family, new Date());
  });
}
