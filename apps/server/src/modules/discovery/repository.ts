/** Select public fields and batch related records with a fixed query budget. */
import type { Prisma, PrismaClient } from "@prisma/client";
import { env } from "../../config/env";
import { prisma } from "../../lib/prisma";
import type { Anchor } from "./pagination";
import type { VenueQuery } from "./schema";

const publicVenue = {
  status: "approved",
  deletedAt: null,
  city: { isActive: true },
} as const;
const venueKey = (citySlug: string, slug: string) => ({
  ...publicVenue,
  slug,
  city: { isActive: true, slug: citySlug },
});
const venueHeadFields = {
  name: true,
  slug: true,
  coverUrl: true,
  city: { select: { name: true, slug: true } },
} as const;
const city = { id: true, name: true, slug: true, state: true } as const;
const sport = {
  id: true,
  name: true,
  slug: true,
  icon: true,
  defaultTeamSizeCount: true,
} as const;
const venue = {
  id: true,
  name: true,
  slug: true,
  address: true,
  coverUrl: true,
  ratingAvg: true,
  ratingCount: true,
  city: { select: city },
} as const;
const resource = {
  id: true,
  name: true,
  slug: true,
  slotMinutes: true,
  opensAtMinutes: true,
  closesAtMinutes: true,
  basePricePaise: true,
  sport: { select: sport },
} as const;

function venueFilters(query: VenueQuery): Prisma.VenueWhereInput {
  const contains = query.q
    ? {
        contains: query.q,
        ...(env.DATABASE_PROVIDER === "postgresql"
          ? { mode: "insensitive" as const }
          : {}),
      }
    : undefined;
  return {
    ...publicVenue,
    city: { isActive: true, slug: query.city },
    resources: query.sport
      ? { some: { isActive: true, sport: { slug: query.sport } } }
      : undefined,
    OR: contains ? [{ name: contains }, { address: contains }] : undefined,
  };
}

function afterAnchor(anchor?: Anchor, ranked = false): Prisma.VenueWhereInput {
  if (!anchor) return {};
  if (!ranked) return { id: { lt: anchor.id } };
  return {
    OR: [
      { ratingAvg: { lt: anchor.rating } },
      { ratingAvg: anchor.rating, id: { lt: anchor.id } },
    ],
  };
}

export function discoveryRepository(db: PrismaClient = prisma) {
  return {
    cities: (limit: number, anchor?: Anchor) =>
      db.city.findMany({
        where: { isActive: true, id: { gt: anchor?.id } },
        select: city,
        orderBy: { id: "asc" },
        take: limit,
      }),
    sports: (limit: number, anchor?: Anchor) =>
      db.sport.findMany({
        where: { id: { gt: anchor?.id } },
        select: sport,
        orderBy: { id: "asc" },
        take: limit,
      }),
    venues: (query: VenueQuery, limit: number, anchor?: Anchor) => {
      const ranked = query.sort === "rating";
      return db.venue.findMany({
        where: { AND: [venueFilters(query), afterAnchor(anchor, ranked)] },
        select: {
          ...venue,
          _count: { select: { resources: { where: { isActive: true } } } },
        },
        orderBy: [
          ...(ranked ? [{ ratingAvg: "desc" as const }] : []),
          { id: "desc" },
        ],
        take: limit,
      });
    },
    venue: (citySlug: string, slug: string) =>
      db.venue.findFirst({
        where: venueKey(citySlug, slug),
        select: {
          ...venue,
          description: true,
          amenities: true,
          resources: {
            where: { isActive: true },
            orderBy: { id: "asc" },
            select: resource,
          },
        },
      }),
    venueHead: (citySlug: string, slug: string) =>
      db.venue.findFirst({
        where: venueKey(citySlug, slug),
        select: { ...venueHeadFields, description: true, address: true },
      }),
    resourceHead: (citySlug: string, venueSlug: string, slug: string) =>
      db.resource.findFirst({
        where: { isActive: true, slug, venue: venueKey(citySlug, venueSlug) },
        select: {
          name: true,
          slug: true,
          venue: { select: venueHeadFields },
          sport: { select: { name: true } },
        },
      }),
    resource: (citySlug: string, venueSlug: string, slug: string) =>
      db.resource.findFirst({
        where: {
          isActive: true,
          slug,
          venue: venueKey(citySlug, venueSlug),
        },
        select: { ...resource, venue: { select: venue } },
      }),
    landing: async (sportSlug: string, citySlug: string) => {
      const [place, activity] = await Promise.all([
        db.city.findFirst({
          where: { slug: citySlug, isActive: true },
          select: city,
        }),
        db.sport.findUnique({ where: { slug: sportSlug }, select: sport }),
      ]);
      return place && activity ? { city: place, sport: activity } : null;
    },
    sitemapCounts: async () =>
      Promise.all([
        db.venue.count({ where: publicVenue }),
        db.resource.count({ where: { isActive: true, venue: publicVenue } }),
      ]),
    sitemapVenues: (skip: number, take: number) =>
      db.venue.findMany({
        where: publicVenue,
        select: { slug: true, city: { select: { slug: true } } },
        orderBy: { id: "asc" },
        skip,
        take,
      }),
    sitemapResources: (skip: number, take: number) =>
      db.resource.findMany({
        where: { isActive: true, venue: publicVenue },
        select: {
          slug: true,
          venue: { select: { slug: true, city: { select: { slug: true } } } },
        },
        orderBy: { id: "asc" },
        skip,
        take,
      }),
  };
}
