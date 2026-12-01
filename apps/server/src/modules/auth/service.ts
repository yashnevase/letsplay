/** Keep account changes, token consumption and queued mail atomic. */
import { setTimeout as wait } from "node:timers/promises";
import { RESET_TTL_MS, DAY, MINUTE } from "../../constants/auth";
import { AppError } from "../../lib/app-error";
import {
  hashPassword,
  opaqueToken,
  signedNonce,
  tokenHash,
  verifyPassword,
} from "../../lib/credentials";
import { createId } from "../../lib/ids";
import { accountMail, type TokenPurpose } from "../../lib/mailer/message";
import { unitOfWork } from "../../lib/prisma";
import { authRepository, isUniqueConflict } from "./repository";

const repo = authRepository();
const transact = unitOfWork(authRepository);
const invalidToken = () =>
  new AppError("VALIDATION", 400, "Invalid or expired token");

async function enqueue(
  tx: ReturnType<typeof authRepository>,
  user: { id: string; email: string },
  purpose: TokenPurpose,
  ttl: number,
) {
  const now = new Date();
  const nonce = opaqueToken();
  await tx.createUserToken({
    userId: user.id,
    tokenHash: tokenHash(signedNonce(purpose, nonce)),
    kind: purpose,
    expiresAt: new Date(now.getTime() + ttl),
  });
  await tx.queue(accountMail(user.email, purpose, nonce));
}

export async function signupAccount(data: {
  email: string;
  name: string;
  password: string;
}) {
  const { password, ...profile } = data;
  const passwordHash = await hashPassword(password);
  try {
    await transact(async (tx) => {
      const user = await tx.createUser({
        ...profile,
        username: "player-" + createId().toLowerCase(),
        passwordHash,
      });
      await enqueue(tx, user, "verify_email", DAY);
    });
  } catch (error) {
    if (!isUniqueConflict(error)) throw error;
  }
}

export async function requestReset(email: string) {
  const minimumResponse = wait(150);
  try {
    const candidate = await repo.userByEmail(email);
    if (!candidate) return;
    await transact(async (tx) => {
      if (!(await tx.lockUser(candidate.id)).count) return;
      if (await tx.recentReset(candidate.id, new Date(Date.now() - MINUTE)))
        return;
      await enqueue(tx, candidate, "reset_password", RESET_TTL_MS);
    });
  } finally {
    await minimumResponse;
  }
}

export async function redeemToken(
  presented: string,
  purpose: TokenPurpose,
  password: string,
) {
  const candidate = await repo.userToken(tokenHash(presented));
  if (
    !candidate ||
    candidate.kind !== purpose ||
    candidate.usedAt ||
    candidate.expiresAt <= new Date()
  )
    throw invalidToken();
  const replacementHash = await hashPassword(password);
  await transact(async (tx) => {
    if (!(await tx.lockUser(candidate.userId)).count) throw invalidToken();
    const now = new Date();
    if (!(await tx.consumeUserToken(candidate.id, purpose, now)).count)
      throw invalidToken();
    // Both actions prove mailbox ownership and replace any pending signup credential.
    await tx.replacePassword(candidate.userId, replacementHash, true);
    await tx.revokeOtherFamilies(candidate.userId, now);
    await tx.retireUserTokens(candidate.userId, "verify_email", now);
    await tx.retireUserTokens(candidate.userId, "reset_password", now);
  });
}

export async function changePassword(
  actor: { id: string; family: string; tokenVersion: number },
  current: string,
  replacement: string,
) {
  const candidate = await repo.userById(actor.id);
  if (!candidate || !(await verifyPassword(candidate.passwordHash, current)))
    throw new AppError("UNAUTHENTICATED", 401, "Invalid current password");
  const replacementHash = await hashPassword(replacement);
  return transact(async (tx) => {
    const now = new Date();
    if (
      !(await tx.lockUser(actor.id)).count ||
      !(await tx.activeSession(actor.id, actor.family, actor.tokenVersion, now))
    )
      throw new AppError("UNAUTHENTICATED", 401, "Invalid session");
    const user = await tx.replacePassword(actor.id, replacementHash);
    await tx.revokeOtherFamilies(actor.id, now, actor.family);
    await tx.retireUserTokens(actor.id, "reset_password", now);
    return user;
  });
}
