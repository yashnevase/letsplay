/** Provision isolated buyers and one court, with no dependency on demo credentials. */
import { env } from "../src/config/env";
import { BOOKING_STATUS } from "../src/constants/booking";
import { MINUTE_MS } from "../src/constants/discovery";
import { hashPassword, opaqueToken } from "../src/lib/credentials";
import { createId } from "../src/lib/ids";
import { prisma } from "../src/lib/prisma";
import { LOCAL_DAY_MS, localDateAt, localMidnight } from "../src/lib/slot-grid";
import { isLocalDatabase } from "./local-database.cjs";

const raceEnvironment = {
  provider: env.DATABASE_PROVIDER,
  origin: new URL(env.APP_BASE_URL).origin,
};
const disconnectRaceDatabase = () => prisma.$disconnect();

async function createRaceFixtures(buyerCount: number) {
  if (env.NODE_ENV === "production" || !isLocalDatabase(env.DATABASE_URL)) {
    throw new Error(
      "The race test requires a local development or test database",
    );
  }
  const batch = "race-" + createId().toLowerCase();
  const password = opaqueToken();
  const passwordHash = await hashPassword(password);
  const users = Array.from({ length: buyerCount }, (_, index) => {
    const username = batch + "-" + index;
    return {
      id: createId(),
      email: username + "@race.test",
      username,
      passwordHash,
      name: "Race buyer",
      isEmailVerified: true,
    };
  });
  const first = users[0];
  if (!first) throw new Error("The race requires buyers");
  const setup = await prisma.$transaction(async (db) => {
    await db.user.createMany({ data: users });
    const city = await db.city.create({
      data: { slug: batch, name: "Race City", state: "Fixture" },
    });
    const sport = await db.sport.create({
      data: {
        slug: batch,
        name: "Race Sport",
        icon: "ball",
        defaultTeamSizeCount: 2,
      },
    });
    const venue = await db.venue.create({
      data: {
        slug: batch,
        ownerId: first.id,
        cityId: city.id,
        name: "Race Venue",
        address: "Fixture",
        description: "Fixture",
        status: "approved",
        coverUrl: "/images/demo-court.svg",
        amenities: [],
      },
    });
    const resource = await db.resource.create({
      data: {
        venueId: venue.id,
        sportId: sport.id,
        slug: "race-court",
        name: "Race Court",
        slotMinutes: 60,
        opensAtMinutes: 360,
        closesAtMinutes: 1320,
        basePricePaise: 50000,
      },
    });
    return { city, sport, venue, resource };
  });
  const userIds = users.map((user) => user.id);
  const firstDay = localMidnight(localDateAt(Date.now())) + 2 * LOCAL_DAY_MS;
  const duration = setup.resource.slotMinutes * MINUTE_MS;
  const resourceId = setup.resource.id;
  return {
    buyers: users.map((user) => ({ email: user.email, password })),
    input(round: number) {
      const from = firstDay + (round - 1) * LOCAL_DAY_MS + 18 * 60 * MINUTE_MS;
      return {
        resourceId,
        startsAt: new Date(from).toISOString(),
        endsAt: new Date(from + duration).toISOString(),
      };
    },
    async inspect(start: string, end: string) {
      const startsAt = new Date(start);
      const bookings = await prisma.booking.findMany({
        where: {
          resourceId,
          startsAt,
          status: { in: [BOOKING_STATUS.held, BOOKING_STATUS.confirmed] },
        },
        select: { id: true },
      });
      const slots = await prisma.bookingSlot.findMany({
        where: { resourceId, slotStart: { gte: startsAt, lt: new Date(end) } },
        select: { bookingId: true },
      });
      return { bookings, slots };
    },
    async cleanup() {
      await prisma.$transaction([
        prisma.bookingSlot.deleteMany({ where: { resourceId } }),
        prisma.booking.deleteMany({ where: { resourceId } }),
        prisma.refreshToken.deleteMany({ where: { userId: { in: userIds } } }),
        prisma.resource.delete({ where: { id: resourceId } }),
        prisma.venue.delete({ where: { id: setup.venue.id } }),
        prisma.city.delete({ where: { id: setup.city.id } }),
        prisma.sport.delete({ where: { id: setup.sport.id } }),
        prisma.user.deleteMany({ where: { id: { in: userIds } } }),
      ]);
    },
  };
}

export default { createRaceFixtures, disconnectRaceDatabase, raceEnvironment };
