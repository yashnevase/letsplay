/** Create isolated catalog data to exercise real query paths without relying on seed IDs. */
import { prisma } from "../../lib/prisma";
import { createId } from "../../lib/ids";

export async function catalogFixture() {
  const slug = "fixture-" + createId().toLowerCase();
  return prisma.$transaction(async (db) => {
    const city = await db.city.create({
      data: { name: "Fixture City", slug, state: "Fixture" },
    });
    const sport = await db.sport.create({
      data: {
        name: "Fixture Sport",
        slug,
        icon: "ball",
        defaultTeamSizeCount: 2,
      },
    });
    const owner = await db.user.create({
      data: {
        email: slug + "@fixture.test",
        username: slug,
        name: "Fixture",
        passwordHash: "unused",
      },
    });
    const venueData = {
      ownerId: owner.id,
      cityId: city.id,
      address: "Fixture address",
      description: "Venue </script><script>alert(1)</script>",
      coverUrl: "/images/demo-court.svg",
      amenities: [],
    };
    const venue = await db.venue.create({
      data: {
        ...venueData,
        slug,
        name: "Fixture Sport Centre",
        status: "approved",
      },
    });
    const second = await db.venue.create({
      data: {
        ...venueData,
        slug: slug + "-second",
        name: "Fixture Sport Park",
        status: "approved",
      },
    });
    const hidden = await db.venue.create({
      data: {
        ...venueData,
        slug: slug + "-hidden",
        name: "Fixture Hidden",
        status: "pending",
      },
    });
    const resourceData = {
      sportId: sport.id,
      name: "Court One",
      slug: "court-one",
      slotMinutes: 30,
      opensAtMinutes: 360,
      closesAtMinutes: 480,
      basePricePaise: 50000,
      peakPricePaise: 75000,
      peakStartsAtMinutes: 390,
      peakEndsAtMinutes: 420,
    };
    const resource = await db.resource.create({
      data: { ...resourceData, venueId: venue.id },
    });
    await db.resource.create({ data: { ...resourceData, venueId: second.id } });
    const hiddenResource = await db.resource.create({
      data: { ...resourceData, venueId: hidden.id },
    });
    return {
      city,
      sport,
      owner,
      venue,
      second,
      resource,
      hidden,
      hiddenResource,
    };
  });
}

export async function removeFixture(
  fixture: Awaited<ReturnType<typeof catalogFixture>>,
) {
  await prisma.$transaction(async (db) => {
    await db.bookingSlot.deleteMany({
      where: { resourceId: fixture.resource.id },
    });
    await db.booking.deleteMany({ where: { userId: fixture.owner.id } });
    await db.resource.deleteMany({ where: { sportId: fixture.sport.id } });
    await db.venue.deleteMany({ where: { ownerId: fixture.owner.id } });
    await db.sport.delete({ where: { id: fixture.sport.id } });
    await db.city.delete({ where: { id: fixture.city.id } });
    await db.user.delete({ where: { id: fixture.owner.id } });
  });
}
