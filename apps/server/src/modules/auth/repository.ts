/** Keep auth projections and atomic session persistence behind repository operations. */
import { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import type { TokenPurpose } from "../../lib/mailer/message";

const userSelect = {
  id: true,
  email: true,
  role: true,
  tokenVersion: true,
  passwordHash: true,
  isEmailVerified: true,
  disabledAt: true,
  deletedAt: true,
} as const;

export function isUniqueConflict(error: unknown) {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

export function authRepository(db: Prisma.TransactionClient = prisma) {
  return {
    userByEmail: (email: string) =>
      db.user.findUnique({ where: { email }, select: userSelect }),
    userById: (id: string) =>
      db.user.findUnique({ where: { id }, select: userSelect }),
    createUser: (data: {
      email: string;
      name: string;
      username: string;
      passwordHash: string;
    }) => db.user.create({ data, select: userSelect }),
    lockUser: (id: string) =>
      db.user.updateMany({
        where: { id, deletedAt: null, disabledAt: null },
        data: { tokenVersion: { increment: 0 } },
      }),
    queue: (data: {
      to: string;
      template: string;
      payload: Prisma.InputJsonObject;
    }) => db.emailOutbox.create({ data }),
    createUserToken: (data: {
      tokenHash: string;
      userId: string;
      kind: TokenPurpose;
      expiresAt: Date;
    }) => db.userToken.create({ data }),
    userToken: (tokenHash: string) =>
      db.userToken.findUnique({ where: { tokenHash } }),
    recentReset: (userId: string, since: Date) =>
      db.userToken.findFirst({
        where: {
          userId,
          kind: "reset_password",
          createdAt: { gte: since },
          usedAt: null,
        },
        select: { id: true },
      }),
    retireUserTokens: (userId: string, kind: TokenPurpose, now: Date) =>
      db.userToken.updateMany({
        where: { userId, kind, usedAt: null },
        data: { usedAt: now },
      }),
    consumeUserToken: (id: string, kind: TokenPurpose, now: Date) =>
      db.userToken.updateMany({
        where: { id, kind, expiresAt: { gt: now }, usedAt: null },
        data: { usedAt: now },
      }),
    replacePassword: (id: string, passwordHash: string, verifyEmail?: true) =>
      db.user.update({
        where: { id },
        data: {
          passwordHash,
          isEmailVerified: verifyEmail,
          tokenVersion: { increment: 1 },
        },
        select: userSelect,
      }),
    refreshByHash: (tokenHash: string) =>
      db.refreshToken.findUnique({ where: { tokenHash } }),
    createRefresh: (data: {
      userId: string;
      tokenHash: string;
      familyId: string;
      expiresAt: Date;
    }) => db.refreshToken.create({ data }),
    rotateRefresh: (id: string, replacedById: string, now: Date) =>
      db.refreshToken.update({
        where: { id },
        data: { replacedById, revokedAt: now },
      }),
    revokeFamily: (userId: string, familyId: string, now: Date) =>
      db.refreshToken.updateMany({
        where: { userId, familyId, revokedAt: null },
        data: { revokedAt: now },
      }),
    revokeOtherFamilies: (userId: string, now: Date, keepFamily?: string) =>
      db.refreshToken.updateMany({
        where: {
          userId,
          familyId: keepFamily ? { not: keepFamily } : undefined,
          revokedAt: null,
        },
        data: { revokedAt: now },
      }),
    activeSession: (
      userId: string,
      familyId: string,
      tokenVersion: number,
      now: Date,
    ) =>
      db.user.findFirst({
        where: {
          id: userId,
          isEmailVerified: true,
          tokenVersion,
          disabledAt: null,
          deletedAt: null,
          refreshTokens: {
            some: { familyId, revokedAt: null, expiresAt: { gt: now } },
          },
        },
        select: {
          id: true,
          role: true,
          isEmailVerified: true,
          tokenVersion: true,
        },
      }),
  };
}
