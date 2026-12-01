/** Keep demo catalog slugs stable so foreign keys survive repeated setup. */
import type { Prisma } from "@prisma/client";

const cities = [
  { name: "Bengaluru", slug: "bengaluru", state: "Karnataka" },
  { name: "Mumbai", slug: "mumbai", state: "Maharashtra" },
  { name: "Delhi", slug: "delhi", state: "Delhi" },
];
const sports = [
  {
    name: "Football",
    slug: "football",
    icon: "football",
    defaultTeamSizeCount: 5,
  },
  {
    name: "Badminton",
    slug: "badminton",
    icon: "shuttlecock",
    defaultTeamSizeCount: 2,
  },
  {
    name: "Cricket",
    slug: "cricket",
    icon: "cricket",
    defaultTeamSizeCount: 8,
  },
  { name: "Tennis", slug: "tennis", icon: "tennis", defaultTeamSizeCount: 2 },
  {
    name: "Basketball",
    slug: "basketball",
    icon: "basketball",
    defaultTeamSizeCount: 5,
  },
  {
    name: "Pickleball",
    slug: "pickleball",
    icon: "paddle",
    defaultTeamSizeCount: 2,
  },
];
const venues = [
  {
    name: "Indiranagar Sports Hub",
    slug: "indiranagar-sports-hub",
    city: "bengaluru",
    address: "Indiranagar, Bengaluru",
    sport: "football",
    courts: 3,
    status: "approved",
  },
  {
    name: "Jayanagar Racket Club",
    slug: "jayanagar-racket-club",
    city: "bengaluru",
    address: "Jayanagar, Bengaluru",
    sport: "badminton",
    courts: 2,
    status: "approved",
  },
  {
    name: "Andheri Play Park",
    slug: "andheri-play-park",
    city: "mumbai",
    address: "Andheri, Mumbai",
    sport: "cricket",
    courts: 2,
    status: "approved",
  },
  {
    name: "Dwarka Courts",
    slug: "dwarka-courts",
    city: "delhi",
    address: "Dwarka, Delhi",
    sport: "tennis",
    courts: 2,
    status: "approved",
  },
  {
    name: "Bandra Sports Centre",
    slug: "bandra-sports-centre",
    city: "mumbai",
    address: "Bandra, Mumbai",
    sport: "pickleball",
    courts: 0,
    status: "pending",
  },
];
export const demoCoverUrl = "/images/demo-court.svg";

/** Insert reference rows before building their dependent fixtures. */
export async function seedReference(tx: Prisma.TransactionClient) {
  const cityBySlug = new Map<string, string>();
  const sportBySlug = new Map<string, string>();
  for (const city of cities) {
    const { id } = await tx.city.upsert({
      where: { slug: city.slug },
      create: city,
      update: {},
    });
    cityBySlug.set(city.slug, id);
  }
  for (const sport of sports) {
    const { id } = await tx.sport.upsert({
      where: { slug: sport.slug },
      create: sport,
      update: {},
    });
    sportBySlug.set(sport.slug, id);
  }
  return { cityBySlug, sportBySlug };
}

/** Require fixture references to be present before writing child rows. */
export function referenceId(index: Map<string, string>, slug: string) {
  const id = index.get(slug);
  if (!id) throw new Error(`Missing demo fixture: ${slug}`);
  return id;
}

/** Upsert venue and resource fixtures, including a venue awaiting approval. */
export async function seedCatalog(
  tx: Prisma.TransactionClient,
  refs: Awaited<ReturnType<typeof seedReference>>,
  { ownerId, secondOwnerId }: { ownerId: string; secondOwnerId: string },
) {
  for (const [index, fixture] of venues.entries()) {
    const { name, slug, city, address, sport, courts, status } = fixture;
    const { id } = await tx.venue.upsert({
      where: { slug },
      create: {
        ownerId: index < 2 ? ownerId : secondOwnerId,
        cityId: referenceId(refs.cityBySlug, city),
        name,
        slug,
        address,
        status,
        description: `Community sports venue in ${address}.`,
        coverUrl: demoCoverUrl,
        amenities: ["parking", "changing rooms", "drinking water"],
      },
      update: {},
    });
    for (let court = 1; court <= courts; court += 1) {
      const resourceSlug = `court-${court}`;
      await tx.resource.upsert({
        where: { venueId_slug: { venueId: id, slug: resourceSlug } },
        create: {
          venueId: id,
          sportId: referenceId(refs.sportBySlug, sport),
          name: `Court ${court}`,
          slug: resourceSlug,
          slotMinutes: 60,
          opensAtMinutes: 360,
          closesAtMinutes: 1320,
          basePricePaise: 80_000,
        },
        update: {},
      });
    }
  }
  const venue = await tx.venue.findUniqueOrThrow({
    where: { slug: "indiranagar-sports-hub" },
  });
  const resource = await tx.resource.findUniqueOrThrow({
    where: { venueId_slug: { venueId: venue.id, slug: "court-1" } },
  });
  return {
    venueId: venue.id,
    resourceId: resource.id,
    cityId: venue.cityId,
    sportId: resource.sportId,
    slotMinutes: resource.slotMinutes,
  };
}
