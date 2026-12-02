/** Fetch each fixed rail with bounded queries and public visibility predicates. */
import { prisma } from "../../lib/prisma";
import {
  gameSelect,
  openGames,
  publicTournament,
  publicVenue,
} from "../community/repository";
import {
  activeAnnouncements,
  activeBanners,
  announcementSelect,
  bannerSelect,
} from "../editorial/repository";
const rail = 8;
const venue = {
  id: true,
  name: true,
  slug: true,
  coverUrl: true,
  ratingAvg: true,
  city: { select: { slug: true, name: true } },
} as const;
export async function homeRails(now: Date) {
  const [
    banners,
    trendingVenues,
    upcomingTournaments,
    openGamesRows,
    pinnedAnnouncements,
  ] = await Promise.all([
    prisma.banner.findMany({
      where: activeBanners(now),
      select: bannerSelect,
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      take: rail,
    }),
    prisma.venue.findMany({
      where: publicVenue,
      select: venue,
      orderBy: [{ ratingAvg: "desc" }, { id: "asc" }],
      take: rail,
    }),
    prisma.tournament.findMany({
      where: {
        ...publicTournament,
        status: { in: ["registration_open", "scheduled"] },
        startsOn: { gte: now },
      },
      select: {
        id: true,
        slug: true,
        name: true,
        startsOn: true,
        entryFeePaise: true,
        maxTeamsCount: true,
        registeredCount: true,
        coverUrl: true,
      },
      orderBy: [{ startsOn: "asc" }, { id: "asc" }],
      take: rail,
    }),
    prisma.lfgPost.findMany({
      where: { ...openGames, startsAt: { gte: now } },
      select: gameSelect,
      orderBy: [{ startsAt: "asc" }, { id: "asc" }],
      take: rail,
    }),
    prisma.announcement.findMany({
      where: {
        ...activeAnnouncements(now),
        scope: "global",
        targetId: null,
        isPinned: true,
      },
      select: announcementSelect,
      orderBy: [{ startsAt: "desc" }, { id: "desc" }],
      take: rail,
    }),
  ]);
  return {
    banners,
    trendingVenues,
    upcomingTournaments,
    openGames: openGamesRows,
    pinnedAnnouncements,
  };
}
export async function eveningInventory(start: Date, end: Date, now: Date) {
  const resources = await prisma.resource.findMany({
    where: { isActive: true, venue: publicVenue },
    take: 32,
    orderBy: [{ venue: { ratingAvg: "desc" } }, { id: "asc" }],
    select: {
      id: true,
      name: true,
      slug: true,
      slotMinutes: true,
      opensAtMinutes: true,
      closesAtMinutes: true,
      basePricePaise: true,
      peakStartsAtMinutes: true,
      peakEndsAtMinutes: true,
      peakPricePaise: true,
      venue: { select: venue },
    },
  });
  const occupied = await prisma.bookingSlot.findMany({
    where: {
      resourceId: { in: resources.map((row) => row.id) },
      slotStart: { gte: start, lt: end },
      booking: {
        OR: [
          { status: "confirmed" },
          { status: "held", holdExpiresAt: { gt: now } },
        ],
      },
    },
    select: { resourceId: true, slotStart: true },
  });
  return { resources, occupied };
}
