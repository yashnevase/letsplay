/** Keep only public profile fields in guest projections. */
import type { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma";
export const publicVenue = {
  status: "approved",
  deletedAt: null,
  city: { isActive: true },
};
export const visibleUser = {
  deletedAt: null,
  disabledAt: null,
  isEmailVerified: true,
};
export const publicTournament = {
  deletedAt: null,
  isPrivate: false,
  status: { in: ["registration_open", "scheduled", "live", "completed"] },
};
const author = { username: true, name: true, avatarUrl: true } as const;
export const openGames = {
  status: "open",
  author: visibleUser,
  city: { isActive: true },
  OR: [{ venueId: null }, { venue: publicVenue }],
} satisfies Prisma.LfgPostWhereInput;
export const gameSelect = {
  id: true,
  sportId: true,
  cityId: true,
  venueId: true,
  startsAt: true,
  spotsTotalCount: true,
  spotsFilledCount: true,
  note: true,
  author: { select: author },
} as const;
export function communityRepository(db: Prisma.TransactionClient = prisma) {
  return {
    games: ({
      sport,
      city,
      from,
      cursor,
      limit,
    }: {
      sport?: string;
      city?: string;
      from: Date;
      cursor?: string;
      limit: number;
    }) =>
      db.lfgPost.findMany({
        where: {
          ...openGames,
          sportId: sport,
          cityId: city,
          startsAt: { gte: from },
        },
        select: gameSelect,
        take: limit + 1,
        orderBy: [{ startsAt: "asc" }, { id: "asc" }],
        cursor: cursor ? { id: cursor } : undefined,
        skip: cursor ? 1 : 0,
      }),
    city: (id: string) =>
      db.city.findFirst({
        where: { id, isActive: true },
        select: { id: true },
      }),
    sport: (id: string) =>
      db.sport.findUnique({ where: { id }, select: { id: true } }),
    venue: (id: string, cityId: string) =>
      db.venue.findFirst({
        where: { ...publicVenue, id, cityId },
        select: { id: true },
      }),
    create: (data: Prisma.LfgPostUncheckedCreateInput) =>
      db.lfgPost.create({ data }),
    lock: (id: string, authorId?: string) =>
      db.lfgPost.updateMany({
        where: { id, authorId },
        data: { spotsFilledCount: { increment: 0 } },
      }),
    post: (id: string) => db.lfgPost.findUniqueOrThrow({ where: { id } }),
    publicGame: (id: string) =>
      db.lfgPost.findFirst({
        where: { id, ...openGames },
        select: { id: true },
      }),
    ownedGame: (id: string, authorId: string) =>
      db.lfgPost.findFirst({ where: { id, authorId }, select: { id: true } }),
    requests: (postId: string, limit: number, cursor?: string) =>
      db.lfgRequest.findMany({
        where: { postId, id: { lt: cursor } },
        select: {
          id: true,
          userId: true,
          status: true,
          user: { select: author },
        },
        orderBy: { id: "desc" },
        take: limit + 1,
      }),
    close: (id: string) =>
      db.lfgPost.update({ where: { id }, data: { status: "closed" } }),
    auditClose: (actorId: string, entityId: string) =>
      db.auditLog.create({
        data: {
          actorId,
          entityId,
          entityType: "lfg_post",
          action: "lfg:close",
          meta: {},
        },
      }),
    join: (postId: string, userId: string) =>
      db.lfgRequest.upsert({
        where: { postId_userId: { postId, userId } },
        create: { postId, userId },
        update: {},
      }),
    entry: (postId: string, userId: string) =>
      db.lfgRequest.findUnique({
        where: { postId_userId: { postId, userId } },
      }),
    reserve: (id: string) =>
      db.lfgPost.updateMany({
        where: {
          id,
          status: "open",
          spotsFilledCount: { lt: db.lfgPost.fields.spotsTotalCount },
        },
        data: { spotsFilledCount: { increment: 1 } },
      }),
    decide: (id: string, status: string) =>
      db.lfgRequest.update({ where: { id }, data: { status } }),
    closeFilled: (id: string) =>
      db.lfgPost.updateMany({
        where: {
          id,
          spotsFilledCount: { equals: db.lfgPost.fields.spotsTotalCount },
        },
        data: { status: "full" },
      }),
    profileHead: (username: string) =>
      db.user.findFirst({
        where: { username, ...visibleUser },
        select: { name: true, bio: true },
      }),
    profile: (username: string) =>
      db.user.findFirst({
        where: { username, ...visibleUser },
        select: {
          ...author,
          bio: true,
          city: { select: { name: true, slug: true } },
          _count: {
            select: {
              bookings: { where: { status: "confirmed", kind: "player" } },
              registrations: {
                where: { status: "confirmed", tournament: publicTournament },
              },
            },
          },
          achievements: {
            where: { tournament: publicTournament },
            select: {
              id: true,
              kind: true,
              awardedAt: true,
              tournament: { select: { slug: true, name: true } },
            },
            orderBy: [{ awardedAt: "desc" }, { id: "desc" }],
            take: 50,
          },
        },
      }),
    audit: (actorId: string, entityId: string, status: string) =>
      db.auditLog.create({
        data: {
          actorId,
          entityId,
          entityType: "lfg_request",
          action: "lfg:decision",
          meta: { status },
        },
      }),
  };
}
