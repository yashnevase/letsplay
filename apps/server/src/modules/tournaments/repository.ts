/** Serialize quota, registration and results through portable database row locks. */
import { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { REGISTRATION_OPEN } from "../../constants/schedule";
import { retryableBookingError } from "../bookings/repository";
export const retryableTournamentError = retryableBookingError;

export function tournamentRepository(db: Prisma.TransactionClient = prisma) {
  return {
    lockOrganizer: (id: string) =>
      db.user.updateMany({
        where: { id },
        data: { tokenVersion: { increment: 0 } },
      }),
    lockQuota: (userId: string) =>
      db.organizerLimit.updateMany({
        where: { userId },
        data: { maxActiveTournamentsCount: { increment: 0 } },
      }),
    quota: (userId: string) =>
      db.organizerLimit.findUnique({ where: { userId } }),
    activeCount: (ownerId: string) =>
      db.tournament.count({
        where: {
          ownerId,
          deletedAt: null,
          status: { notIn: ["completed", "cancelled"] },
        },
      }),
    sport: (id: string) =>
      db.sport.findUnique({ where: { id }, select: { id: true } }),
    venue: (id: string, ownerId: string) =>
      db.venue.findFirst({
        where: { id, ownerId, status: "approved", deletedAt: null },
        select: { id: true },
      }),
    create: (data: Prisma.TournamentUncheckedCreateInput) =>
      db.tournament.create({ data }),
    lock: (id: string, ownerId?: string) =>
      db.tournament.updateMany({
        where: { id, ownerId, deletedAt: null },
        data: { registeredCount: { increment: 0 } },
      }),
    byId: (id: string) => db.tournament.findUniqueOrThrow({ where: { id } }),
    setStatus: (id: string, status: string) =>
      db.tournament.update({ where: { id }, data: { status } }),
    reserve: (id: string) =>
      db.tournament.updateMany({
        where: {
          id,
          status: REGISTRATION_OPEN,
          registeredCount: { lt: db.tournament.fields.maxTeamsCount },
        },
        data: { registeredCount: { increment: 1 } },
      }),
    entry: (tournamentId: string, teamName: string) =>
      db.registration.findUnique({
        where: { tournamentId_teamName: { tournamentId, teamName } },
      }),
    createEntry: (data: Prisma.RegistrationUncheckedCreateInput) =>
      db.registration.create({ data }),
    renewEntry: (id: string, data: Prisma.RegistrationUncheckedUpdateInput) =>
      db.registration.update({ where: { id }, data }),
    due: (now: Date, take: number) =>
      db.registration.findMany({
        where: {
          status: "pending_payment",
          expiresAt: { lte: now },
          tournament: { deletedAt: null },
        },
        orderBy: [{ expiresAt: "asc" }, { id: "asc" }],
        take,
        select: { tournamentId: true },
      }),
    async expire(id: string, now: Date) {
      const { count } = await db.registration.updateMany({
        where: {
          tournamentId: id,
          status: "pending_payment",
          expiresAt: { lte: now },
        },
        data: { status: "expired" },
      });
      if (count)
        await db.tournament.update({
          where: { id },
          data: { registeredCount: { decrement: count } },
        });
      return count;
    },
    matchScope: (id: string, ownerId?: string) =>
      db.match.findFirst({
        where: { id, tournament: { ownerId, deletedAt: null } },
        select: { tournamentId: true },
      }),
    matches: (tournamentId: string) =>
      db.match.findMany({
        where: { tournamentId, status: { not: "cancelled" } },
        orderBy: [{ round: "asc" }, { id: "asc" }],
      }),
    score: (id: string, homeScore: number, awayScore: number) =>
      db.match.update({
        where: { id },
        data: { homeScore, awayScore, status: "completed" },
      }),
    advance: async (tournamentId: string, id: string, winner: string) => {
      await db.match.updateMany({
        where: { tournamentId, homeSourceMatchId: id, status: "scheduled" },
        data: { homeRegistrationId: winner },
      });
      await db.match.updateMany({
        where: { tournamentId, awaySourceMatchId: id, status: "scheduled" },
        data: { awayRegistrationId: winner },
      });
    },
    recipients: (ids: string[]) =>
      db.registration.findMany({
        where: { id: { in: ids } },
        select: { userId: true },
      }),
    award: (
      userId: string,
      tournamentId: string,
      kind: string,
      awardedAt: Date,
    ) =>
      db.achievement.upsert({
        where: { userId_kind_tournamentId: { userId, kind, tournamentId } },
        update: {},
        create: { userId, tournamentId, kind, awardedAt },
      }),
    audit: (actorId: string, entityId: string, action: string) =>
      db.auditLog.create({
        data: { actorId, entityId, entityType: "tournament", action, meta: {} },
      }),
  };
}
export type TournamentRepository = ReturnType<typeof tournamentRepository>;
