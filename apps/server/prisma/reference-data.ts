/** Canonical city and sport records shared by production initialization and demos. */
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
