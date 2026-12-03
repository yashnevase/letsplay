/** Fetch each fixed rail with bounded queries and public visibility predicates. */
import type { DatabaseTransaction } from "../../lib/prisma";
import {
  gameSelect,
  openGames,
  publicTournament,
  publicVenue,
  visibleUser,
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
async function homeRails(prisma: DatabaseTransaction, now: Date) {
  const [
    banners,
    trendingVenues,
    upcomingTournaments,
    openGamesRows,
    pinnedAnnouncements,
    winners,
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
    prisma.achievement.findMany({
      where: {
        kind: "tournament_winner",
        user: visibleUser,
        tournament: { isPrivate: false, deletedAt: null, status: "completed" },
      },
      select: {
        id: true,
        user: { select: { name: true, username: true } },
        tournament: { select: { name: true, slug: true } },
      },
      orderBy: [{ awardedAt: "desc" }, { id: "desc" }],
      take: rail,
    }),
  ]);
  return {
    banners,
    trendingVenues,
    upcomingTournaments,
    openGames: openGamesRows,
    pinnedAnnouncements,
    winners: winners.flatMap((row) =>
      row.tournament
        ? [{ id: row.id, player: row.user, tournament: row.tournament }]
        : [],
    ),
  };
}
async function eveningInventory(
  prisma: DatabaseTransaction,
  start: Date,
  end: Date,
  now: Date,
) {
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

export function homeRepository(db: DatabaseTransaction) {
  return {
    rails: (now: Date) => homeRails(db, now),
    inventory: (start: Date, end: Date, now: Date) =>
      eveningInventory(db, start, end, now),
  };
}
