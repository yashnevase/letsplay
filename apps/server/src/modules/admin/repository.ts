/** Bound staff data access and expose only the fields needed by the staff console. */
import type { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { DEFAULT_ORGANIZER_LIMITS } from "../../constants/auth";
const user = {
  id: true,
  email: true,
  name: true,
  username: true,
  role: true,
  disabledAt: true,
  isEmailVerified: true,
  createdAt: true,
} as const;
export function adminRepository(db: Prisma.TransactionClient = prisma) {
  return {
    venues: (limit: number, cursor?: string) =>
      db.venue.findMany({
        where: { id: { lt: cursor }, deletedAt: null },
        select: {
          id: true,
          name: true,
          status: true,
          city: { select: { name: true } },
        },
        orderBy: { id: "desc" },
        take: limit + 1,
      }),
    limits: (userId: string) =>
      db.organizerLimit.findFirst({
        where: { userId, user: { role: "organizer", deletedAt: null } },
        select: {
          userId: true,
          maxVenuesCount: true,
          maxActiveTournamentsCount: true,
          maxTeamsPerTournamentCount: true,
        },
      }),
    overview: async () => {
      const [
        users,
        venues,
        tournaments,
        bookings,
        organizerApplications,
        revenue,
      ] = await Promise.all([
        db.user.count({ where: { deletedAt: null } }),
        db.venue.count({ where: { deletedAt: null, status: "approved" } }),
        db.tournament.count({
          where: {
            deletedAt: null,
            status: { in: ["registration_open", "scheduled", "live"] },
          },
        }),
        db.booking.count({ where: { status: "confirmed", kind: "player" } }),
        db.organizerApplication.count({ where: { status: "pending" } }),
        db.payment.aggregate({
          where: { status: "paid", provider: "mock" },
          _sum: { amountPaise: true },
        }),
      ]);
      return {
        users,
        venues,
        tournaments,
        bookings,
        organizerApplications,
        testRevenuePaise: revenue._sum.amountPaise ?? 0,
      };
    },
    users: (limit: number, cursor?: string) =>
      db.user.findMany({
        where: { id: { lt: cursor }, deletedAt: null },
        select: user,
        orderBy: { id: "desc" },
        take: limit + 1,
      }),
    applications: (limit: number, cursor?: string) =>
      db.organizerApplication.findMany({
        where: { id: { lt: cursor } },
        orderBy: { id: "desc" },
        take: limit + 1,
      }),
    auditLog: (limit: number, cursor?: string) =>
      db.auditLog.findMany({
        where: { id: { lt: cursor } },
        orderBy: { id: "desc" },
        select: {
          id: true,
          actorId: true,
          action: true,
          entityType: true,
          entityId: true,
          meta: true,
          createdAt: true,
        },
        take: limit + 1,
      }),
    venue: (id: string) =>
      db.venue.findFirst({
        where: { id, deletedAt: null },
        select: { id: true, name: true, ownerId: true, status: true },
      }),
    lockVenue: (id: string) =>
      db.venue.updateMany({
        where: { id, deletedAt: null },
        data: { updatedAt: new Date() },
      }),
    updateVenue: (id: string, status: string) =>
      db.venue.update({
        where: { id },
        data: { status },
        select: { id: true, name: true, ownerId: true, status: true },
      }),
    lockUser: (id: string) =>
      db.user.updateMany({
        where: { id, deletedAt: null },
        data: { tokenVersion: { increment: 0 } },
      }),
    user: (id: string) =>
      db.user.findUniqueOrThrow({ where: { id }, select: user }),
    updateUser: (
      id: string,
      data: { role?: string; disabledAt?: Date | null },
    ) =>
      db.user.update({
        where: { id },
        data: { ...data, tokenVersion: { increment: 1 } },
        select: user,
      }),
    revoke: (userId: string, now: Date) =>
      db.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      }),
    ensureLimits: (userId: string) =>
      db.organizerLimit.upsert({
        where: { userId },
        create: { userId, ...DEFAULT_ORGANIZER_LIMITS },
        update: {},
      }),
    audit: (
      actorId: string,
      action: string,
      entityType: string,
      entityId: string,
      meta: Prisma.InputJsonObject,
    ) =>
      db.auditLog.create({
        data: { actorId, action, entityType, entityId, meta },
      }),
  };
}
