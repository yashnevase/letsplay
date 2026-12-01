/** Use stable ULIDs for fixtures without a natural unique key. */
import type { Prisma } from "@prisma/client";
import { demoCoverUrl } from "./catalog";

function seedId(number: number) {
  return `01M8RM8Y7H68D6A7CNX2AEN${String(number).padStart(3, "0")}`;
}

/** Populate the fixed home rails and discovery examples. */
export async function seedCommunity(
  tx: Prisma.TransactionClient,
  refs: {
    adminId: string;
    playerId: string;
    secondPlayerId: string;
    venueId: string;
    cityId: string;
    sportId: string;
  },
  tournamentId: string,
  now: Date,
  startsAt: Date,
) {
  const announcements = [
    {
      scope: "global",
      title: "Welcome to LetsPlay",
      body: "Browse venues and discover upcoming games.",
      isPinned: true,
    },
    {
      scope: "venue",
      targetId: refs.venueId,
      title: "Evening court access",
      body: "Please check in at the main entrance.",
    },
    {
      scope: "tournament",
      targetId: tournamentId,
      title: "Five-a-side cup",
      body: "Team check-in opens before the first round.",
    },
  ];
  for (const [index, announcement] of announcements.entries()) {
    const id = seedId(index + 1);
    await tx.announcement.upsert({
      where: { id },
      create: { ...announcement, id, startsAt: now, createdById: refs.adminId },
      update: {},
    });
  }
  const banners = [
    { title: "Find your next game", linkUrl: "/find-players" },
    {
      title: "Book a court in Bengaluru",
      linkUrl: "/venues/bengaluru/indiranagar-sports-hub",
    },
    {
      title: "Five-a-side cup",
      linkUrl: "/tournaments/bengaluru-five-a-side-cup",
    },
  ];
  for (const [index, banner] of banners.entries()) {
    const id = seedId(index + 4);
    await tx.banner.upsert({
      where: { id },
      create: {
        ...banner,
        id,
        imageUrl: demoCoverUrl,
        sortOrder: index,
        isActive: true,
        startsAt: now,
      },
      update: {},
    });
  }
  const posts = [
    {
      authorId: refs.playerId,
      spotsTotalCount: 3,
      note: "Looking for players for a casual five-a-side game.",
    },
    {
      authorId: refs.secondPlayerId,
      spotsTotalCount: 2,
      note: "Join us for an evening kickabout.",
    },
  ];
  for (const [index, post] of posts.entries()) {
    const id = seedId(index + 7);
    await tx.lfgPost.upsert({
      where: { id },
      create: {
        ...post,
        id,
        sportId: refs.sportId,
        cityId: refs.cityId,
        venueId: refs.venueId,
        startsAt,
        spotsFilledCount: 0,
        status: "open",
      },
      update: {},
    });
  }
}
