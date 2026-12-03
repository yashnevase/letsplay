/** Select bounded public fixtures and hide draft or private tournaments. */
import { prisma } from "../../../lib/prisma";
const visible = {
  deletedAt: null,
  isPrivate: false,
  status: { in: ["registration_open", "scheduled", "live", "completed"] },
};
const card = {
  id: true,
  slug: true,
  name: true,
  coverUrl: true,
  format: true,
  status: true,
  entryFeePaise: true,
  registeredCount: true,
  maxTeamsCount: true,
  startsOn: true,
  endsOn: true,
  sport: { select: { name: true, slug: true } },
  venue: {
    select: { name: true, city: { select: { name: true, slug: true } } },
  },
} as const;
export const tournamentReads = {
  list: (input: {
    sport?: string;
    city?: string;
    status?: string;
    cursor?: string;
    limit: number;
  }) =>
    prisma.tournament.findMany({
      where: {
        ...visible,
        id: { lt: input.cursor },
        sport: input.sport ? { slug: input.sport } : undefined,
        venue: input.city ? { city: { slug: input.city } } : undefined,
        ...(input.status ? { status: input.status } : {}),
      },
      select: card,
      orderBy: { id: "desc" },
      take: input.limit + 1,
    }),
  detail: (slug: string) =>
    prisma.tournament.findFirst({
      where: { ...visible, slug },
      select: {
        ...card,
        rules: true,
        registrations: {
          where: { status: "confirmed" },
          select: { id: true, teamName: true },
          orderBy: { id: "asc" },
          take: 128,
        },
        matches: {
          where: { status: { not: "cancelled" } },
          orderBy: [{ round: "asc" }, { startsAt: "asc" }],
          select: {
            id: true,
            round: true,
            homeRegistrationId: true,
            awayRegistrationId: true,
            homeScore: true,
            awayScore: true,
            status: true,
            startsAt: true,
            resource: { select: { name: true } },
            resourceId: true,
          },
          take: 2016,
        },
      },
    }),
  head: (slug: string) =>
    prisma.tournament.findFirst({
      where: { ...visible, slug },
      select: { name: true, rules: true, coverUrl: true },
    }),
  managed: (ownerId: string | undefined, limit: number, cursor?: string) =>
    prisma.tournament.findMany({
      where: { deletedAt: null, ownerId, id: { lt: cursor } },
      select: { ...card, venueId: true },
      orderBy: { id: "desc" },
      take: limit + 1,
    }),
};
