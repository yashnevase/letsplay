/** Verify the authenticated HTTP contract separately from database lifecycle tests. */
import { randomUUID } from "node:crypto";
import { afterAll, expect, it } from "vitest";
import { hashPassword } from "../../lib/credentials";
import { prisma } from "../../lib/prisma";
import {
  api,
  createUser,
  login,
  mutate,
  password,
  requiresDatabase,
  uniqueEmail,
} from "../auth/auth.test-support";
import {
  catalogFixture,
  removeFixture,
} from "../discovery/catalog.test-support";

const holdPath = "/api/v1/bookings/hold";
const id = "01M8RM8Y7H68D6A7CNX2AENSQR";
const input = {
  resourceId: id,
  startsAt: "2099-02-01T01:00:00.000Z",
  endsAt: "2099-02-01T01:30:00.000Z",
};
afterAll(() => prisma.$disconnect());

it("requires a session for booking mutations and validates input", async () => {
  const client = api();
  await client
    .post(holdPath)
    .set("Idempotency-Key", randomUUID())
    .send(input)
    .expect(401);
  await client
    .post(holdPath)
    .send({ ...input, amountPaise: 1 })
    .expect(400);
  await client.post(`/api/v1/bookings/${id}/cancel`).send({}).expect(401);
  await client.post("/api/v1/bookings/invalid/cancel").send({}).expect(400);
});

it.runIf(requiresDatabase)(
  "replays a hold, returns conflict hints, and limits cancellation to its owner",
  async () => {
    const fixture = await catalogFixture();
    const other = await createUser(uniqueEmail());
    try {
      const owner = await prisma.user.update({
        where: { id: fixture.owner.id },
        data: {
          passwordHash: await hashPassword(password),
          isEmailVerified: true,
        },
      });
      const client = api();
      const { cookies } = await login(client, owner.email);
      const { cookies: stranger } = await login(client, other.email);
      const requested = { ...input, resourceId: fixture.resource.id };
      const key = randomUUID();
      await mutate(client, "/bookings/hold", cookies, requested).expect(400);
      await mutate(client, "/bookings/hold", cookies, requested)
        .set("Idempotency-Key", key)
        .set("X-CSRF-Token", "invalid")
        .expect(403);

      const first = await mutate(client, "/bookings/hold", cookies, requested)
        .set("Idempotency-Key", key)
        .expect(201);
      const replay = await mutate(client, "/bookings/hold", cookies, requested)
        .set("Idempotency-Key", key)
        .expect(200);
      expect(replay.body.data).toEqual(first.body.data);
      const conflict = await mutate(
        client,
        "/bookings/hold",
        stranger,
        requested,
      )
        .set("Idempotency-Key", key)
        .expect(409);
      expect(conflict.body.error.code).toBe("SLOT_TAKEN");
      const alternatives = conflict.body.error.details.alternatives as {
        startsAt: string;
        endsAt: string;
      }[];
      expect(alternatives).toHaveLength(3);
      expect(
        alternatives.every(
          (option) =>
            option.startsAt !== requested.startsAt &&
            Date.parse(option.endsAt) - Date.parse(option.startsAt) ===
              30 * 60_000,
        ),
      ).toBe(true);

      const cancelPath = `/bookings/${first.body.data.id}/cancel`;
      await mutate(client, cancelPath, stranger).expect(404);
      await mutate(client, cancelPath, cookies).expect(200);
      await mutate(client, cancelPath, cookies).expect(200);
      await mutate(client, "/bookings/hold", cookies, requested)
        .set("Idempotency-Key", randomUUID())
        .expect(201);
    } finally {
      await prisma.refreshToken.deleteMany({
        where: { userId: { in: [fixture.owner.id, other.id] } },
      });
      await prisma.user.delete({ where: { id: other.id } });
      await removeFixture(fixture);
    }
  },
);
