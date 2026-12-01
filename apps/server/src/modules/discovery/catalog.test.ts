/** Exercise visibility, cache policy, keysets, and availability through guest HTTP routes. */
import request from "supertest";
import { afterAll, expect, it } from "vitest";
import { createApp } from "../../app";
import { prisma } from "../../lib/prisma";
import { catalogFixture, removeFixture } from "./catalog.test-support";

const run = process.env.RUN_DATABASE_TESTS === "true";
afterAll(() => prisma.$disconnect());

it("validates catalog query parameters before touching the database", async () => {
  const api = request(createApp());
  await api.get("/api/v1/cities?limit=51").expect(400);
  await api.get("/api/v1/sports?cursor=invalid").expect(400);
  await api.get("/api/v1/venues?sort=bad").expect(400);
  await api.get("/api/v1/venues?q=%25").expect(400);
  await api.get("/api/v1/venues/INVALID/venue").expect(400);
  await api
    .get("/api/v1/resources/01M8RM8Y7H68D6A7CNX2AENSQR/slots?date=2026-02-30")
    .expect(400);
});

it.runIf(run)(
  "lists catalog records with conditional requests and hides pending venues",
  async () => {
    const f = await catalogFixture();
    try {
      const api = request(createApp());
      const cities = await api.get("/api/v1/cities").expect(200);
      await api.get("/api/v1/sports").expect(200);
      const url = `/api/v1/venues?city=${f.city.slug}&limit=1`;
      const result = await api.get(url).expect(200);
      expect(result.body.data).toHaveLength(1);
      expect(result.body.data[0]).not.toHaveProperty("ownerId");
      expect(result.body.meta.hasMore).toBe(true);
      expect(result.headers["cache-control"]).toContain("public");
      const etag = result.headers.etag;
      if (!etag) throw new Error("Missing catalog ETag");
      await api.get(url).set("If-None-Match", etag).expect(304);
      const cursor = result.body.meta.nextCursor;
      const next = await api.get(url + "&cursor=" + cursor).expect(200);
      expect(next.body.data[0].id).not.toBe(result.body.data[0].id);
      await api.get("/api/v1/venues?sort=newest&cursor=" + cursor).expect(400);
      expect(
        cities.body.data.some(
          (city: { slug: string }) => city.slug === f.city.slug,
        ),
      ).toBe(true);
      await api
        .get(`/api/v1/venues/${f.city.slug}/${f.venue.slug}`)
        .expect(200);
      await api
        .get(`/api/v1/venues/${f.city.slug}/${f.venue.slug}/${f.resource.slug}`)
        .expect(200);
      await api
        .get(`/api/v1/venues/${f.city.slug}/${f.hidden.slug}`)
        .expect(404);
      await api
        .get(`/api/v1/resources/${f.hiddenResource.id}/slots?date=2099-02-01`)
        .expect(404);
    } finally {
      await removeFixture(f);
    }
  },
);

it.runIf(run)(
  "projects canonical coordinates, expired holds and peak prices",
  async () => {
    const f = await catalogFixture();
    const source = new Date("2099-02-01T00:30:00.000Z").getTime();
    try {
      for (const [index, status] of ["confirmed", "held", "held"].entries()) {
        const startsAt = new Date(source + index * 1_800_000);
        await prisma.booking.create({
          data: {
            userId: f.owner.id,
            resourceId: f.resource.id,
            code: f.venue.slug + index,
            kind: "player",
            status,
            startsAt,
            endsAt: new Date(startsAt.getTime() + 1_800_000),
            amountPaise: 50000,
            holdExpiresAt: new Date(
              Date.now() + (index === 1 ? 300_000 : -300_000),
            ),
            slots: { create: { slotStart: startsAt } },
          },
        });
      }
      const grid = await request(createApp())
        .get(`/api/v1/resources/${f.resource.id}/slots?date=2099-02-01`)
        .expect(200);
      expect(
        grid.body.data.slots.map((slot: { status: string }) => slot.status),
      ).toEqual(["booked", "held", "available", "available"]);
      expect(grid.body.data.slots[1]).toMatchObject({
        pricePaise: 75000,
        secondsLeft: expect.any(Number),
      });
      expect(grid.headers["cache-control"]).toContain("must-revalidate");
    } finally {
      await removeFixture(f);
    }
  },
);
