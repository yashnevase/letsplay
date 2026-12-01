/** Verify that the migrated database owns slot occupancy for every booking writer. */
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { afterAll, expect, it } from "vitest";
import { prisma } from "../../lib/prisma";

const slotStart = new Date("2030-12-03T12:30:00.000Z");
const adjacent = new Date("2030-12-03T13:30:00.000Z");

async function setupFixture(suffix: string) {
  return prisma.$transaction(async (tx) => {
    const city = await tx.city.create({
      data: { name: "Slot Test", state: "Test", slug: suffix },
    });
    const sport = await tx.sport.create({
      data: {
        name: "Slot Test",
        slug: suffix,
        icon: "test",
        defaultTeamSizeCount: 5,
      },
    });
    const user = await tx.user.create({
      data: {
        email: `${suffix}@fixture.test`,
        username: suffix,
        name: "Slot Test",
        passwordHash: "fixture",
      },
    });
    const venue = await tx.venue.create({
      data: {
        ownerId: user.id,
        cityId: city.id,
        name: "Slot Test",
        slug: suffix,
        address: "Test",
        description: "Transaction fixture",
        coverUrl: "/images/demo-court.svg",
        amenities: [],
        status: "approved",
      },
    });
    const resource = await tx.resource.create({
      data: {
        venueId: venue.id,
        sportId: sport.id,
        name: "Court",
        slug: "court",
        slotMinutes: 60,
        opensAtMinutes: 360,
        closesAtMinutes: 1320,
        basePricePaise: 8000,
      },
    });
    return { city, sport, user, venue, resource };
  });
}

async function cleanupFixture({
  city,
  sport,
  user,
  venue,
  resource,
}: Awaited<ReturnType<typeof setupFixture>>) {
  await prisma.$transaction([
    prisma.bookingSlot.deleteMany({ where: { resourceId: resource.id } }),
    prisma.booking.deleteMany({ where: { resourceId: resource.id } }),
    prisma.resource.delete({ where: { id: resource.id } }),
    prisma.venue.delete({ where: { id: venue.id } }),
    prisma.user.delete({ where: { id: user.id } }),
    prisma.sport.delete({ where: { id: sport.id } }),
    prisma.city.delete({ where: { id: city.id } }),
  ]);
}

afterAll(() => prisma.$disconnect());

it.runIf(process.env.RUN_DATABASE_TESTS === "true")(
  "rejects a duplicate slot as P2002, rolls back its booking, and accepts an adjacent slot",
  async () => {
    const suffix = randomUUID();
    const fixture = await setupFixture(suffix);
    const { user, resource } = fixture;

    function book(code: string, startsAt: Date, kind = "player") {
      return prisma.booking.create({
        data: {
          code: `${suffix}-${code}`,
          userId: user.id,
          resourceId: resource.id,
          status: "confirmed",
          kind,
          startsAt,
          endsAt: new Date(startsAt.getTime() + 3_600_000),
          amountPaise: 8000,
          slots: { create: { slotStart: startsAt } },
        },
        include: { slots: true },
      });
    }

    try {
      await book("first", slotStart);
      const rejected = await book(
        "duplicate",
        slotStart,
        "blocked_by_host",
      ).catch((error: unknown) => error);
      expect(rejected).toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
      expect(rejected).toMatchObject({
        code: "P2002",
        meta: { target: ["resource_id", "slot_start"] },
      });
      expect(
        await prisma.booking.findUnique({
          where: { code: `${suffix}-duplicate` },
        }),
      ).toBeNull();

      const booking = await book("adjacent", adjacent);
      expect(booking.slots).toMatchObject([
        { resourceId: resource.id, slotStart: adjacent },
      ]);
      expect(
        await prisma.bookingSlot.count({ where: { resourceId: resource.id } }),
      ).toBe(2);
    } finally {
      await cleanupFixture(fixture);
    }
  },
);
