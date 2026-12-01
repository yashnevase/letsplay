/** Keep organizer decisions and quota data in one persistence boundary. */
import type { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import type { Limits } from "./schema";

export function organizerRepository(db: Prisma.TransactionClient = prisma) {
  return {
    byId: (id: string) => db.organizerApplication.findUnique({ where: { id } }),
    latest: (userId: string) =>
      db.organizerApplication.findFirst({
        where: { userId },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      }),
    lockUser: (id: string) =>
      db.user.updateMany({
        where: { id, disabledAt: null, deletedAt: null },
        data: { tokenVersion: { increment: 0 } },
      }),
    user: (id: string) =>
      db.user.findUnique({
        where: { id },
        select: { email: true, isEmailVerified: true, role: true },
      }),
    pending: (userId: string) =>
      db.organizerApplication.findFirst({
        where: { userId, status: "pending" },
      }),
    create: (data: { userId: string; orgName: string; message: string }) =>
      db.organizerApplication.create({ data }),
    decide: (
      id: string,
      data: { status: string; reviewedById: string; reviewNote: string },
    ) =>
      db.organizerApplication.updateMany({
        where: { id, status: "pending" },
        data,
      }),
    promote: (id: string) =>
      db.user.update({
        where: { id },
        data: { role: "organizer", tokenVersion: { increment: 1 } },
      }),
    upsertLimits: (userId: string, limits: Limits) =>
      db.organizerLimit.upsert({
        where: { userId },
        update: limits,
        create: { userId, ...limits },
      }),
    usage: async (ownerId: string) => {
      const active = {
        ownerId,
        deletedAt: null,
        status: { notIn: ["completed", "cancelled"] },
      };
      const venues = await db.venue.count({
        where: { ownerId, deletedAt: null },
      });
      const tournaments = await db.tournament.count({ where: active });
      const teams = await db.tournament.aggregate({
        where: active,
        _max: { maxTeamsCount: true },
      });
      return { venues, tournaments, teams: teams._max.maxTeamsCount ?? 0 };
    },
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
    queue: (data: {
      to: string;
      template: string;
      payload: Prisma.InputJsonObject;
    }) => db.emailOutbox.create({ data }),
  };
}
