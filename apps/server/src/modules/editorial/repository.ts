/** Store editorial state and check its polymorphic scope against authoritative rows. */
import type { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { publicTournament, publicVenue } from "../community/repository";
import type {
  AnnouncementInput,
  AnnouncementPatch,
  BannerInput,
  BannerPatch,
  Target,
} from "./schema";
export const announcementSelect = {
  id: true,
  scope: true,
  targetId: true,
  title: true,
  body: true,
  isPinned: true,
  startsAt: true,
  endsAt: true,
} as const;
export const bannerSelect = {
  id: true,
  title: true,
  imageUrl: true,
  linkUrl: true,
  sortOrder: true,
  startsAt: true,
  endsAt: true,
} as const;
export const activeAnnouncements = (now: Date) => ({
  startsAt: { lte: now },
  OR: [{ endsAt: null }, { endsAt: { gt: now } }],
});
export const activeBanners = (now: Date) => ({
  isActive: true,
  AND: [
    { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
    { OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
  ],
});
export function editorialRepository(db: Prisma.TransactionClient = prisma) {
  return {
    target: async (
      { scope, targetId }: Target,
      ownerId?: string,
      visible = false,
    ) => {
      if (scope === "global") return true;
      if (scope === "venue")
        return !!(await db.venue.findFirst({
          where: {
            id: targetId,
            ownerId,
            deletedAt: null,
            ...(visible ? publicVenue : {}),
          },
          select: { id: true },
        }));
      return !!(await db.tournament.findFirst({
        where: {
          id: targetId,
          ownerId,
          deletedAt: null,
          ...(visible ? publicTournament : {}),
        },
        select: { id: true },
      }));
    },
    announcements: (target: Target, now: Date) =>
      db.announcement.findMany({
        where: {
          ...activeAnnouncements(now),
          scope: target.scope,
          targetId: target.targetId ?? null,
        },
        select: announcementSelect,
        take: 50,
        orderBy: [{ isPinned: "desc" }, { startsAt: "desc" }, { id: "desc" }],
      }),
    staffAnnouncements: (limit: number, cursor?: string) =>
      db.announcement.findMany({
        orderBy: { id: "desc" },
        where: { id: { lt: cursor } },
        take: limit + 1,
      }),
    banners: (limit: number, cursor?: string) =>
      db.banner.findMany({
        orderBy: { id: "desc" },
        where: { id: { lt: cursor } },
        take: limit + 1,
      }),
    lockAnnouncement: (id: string) =>
      db.announcement.updateMany({
        where: { id },
        data: { updatedAt: new Date() },
      }),
    lockBanner: (id: string) =>
      db.banner.updateMany({ where: { id }, data: { updatedAt: new Date() } }),
    announcement: (id: string) =>
      db.announcement.findUniqueOrThrow({ where: { id } }),
    insertAnnouncement: (actorId: string, input: AnnouncementInput) =>
      db.announcement.create({ data: { ...input, createdById: actorId } }),
    updateAnnouncement: (id: string, input: AnnouncementPatch) =>
      db.announcement.update({
        where: { id },
        data: input,
      }),
    deleteAnnouncement: (id: string) =>
      db.announcement.delete({ where: { id }, select: { id: true } }),
    insertBanner: (input: BannerInput) => db.banner.create({ data: input }),
    banner: (id: string) => db.banner.findUniqueOrThrow({ where: { id } }),
    updateBanner: (id: string, input: BannerPatch) =>
      db.banner.update({ where: { id }, data: input }),
    deleteBanner: (id: string) =>
      db.banner.delete({ where: { id }, select: { id: true } }),
    audit: (
      actorId: string,
      action: string,
      entityType: string,
      entityId: string,
    ) =>
      db.auditLog.create({
        data: { actorId, action, entityType, entityId, meta: {} },
      }),
  };
}
