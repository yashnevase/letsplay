/** Exercise LFG contention, public profiles, and owner boundaries on both engines. */
import { expect, it } from "vitest";
import { prisma } from "../../lib/prisma";
import {
  api,
  createUser,
  login,
  mutate,
  requiresDatabase,
  uniqueEmail,
} from "../auth/auth.test-support";
import {
  catalogFixture,
  removeFixture,
} from "../discovery/catalog.test-support";
it.runIf(requiresDatabase)(
  "accepts one of two requests for the final spot and exposes public profile fields",
  async () => {
    const f = await catalogFixture();
    const participant = () => createUser(uniqueEmail());
    const [host, first, second] = await Promise.all([
      participant(),
      participant(),
      participant(),
    ]);
    const ids = [host.id, first.id, second.id];
    const client = api();
    try {
      const sessions = await Promise.all(
        [host, first, second].map((user) => login(client, user.email)),
      );
      const cookies = sessions[0]!.cookies;
      const input = {
        sportId: f.sport.id,
        cityId: f.city.id,
        venueId: f.venue.id,
        startsAt: "2099-02-01T05:00:00Z",
        spotsTotalCount: 1,
        note: "Bring a racket",
      };
      await mutate(client, "/lfg", {}, input).expect(401);
      await mutate(client, "/lfg", cookies, {
        ...input,
        spotsTotalCount: 0,
      }).expect(400);
      const post = (await mutate(client, "/lfg", cookies, input).expect(201))
        .body.data;
      expect(
        (
          await client
            .get("/api/v1/lfg")
            .query({ sport: f.sport.id })
            .expect(200)
        ).body.data,
      ).toHaveLength(1);
      const people = [first, second];
      const requests = await Promise.all(
        people.map((_, index) =>
          mutate(
            client,
            "/lfg/" + post.id + "/request",
            sessions[index + 1]!.cookies,
          ).expect(200),
        ),
      );
      const decide = (userId: string, session = cookies) =>
        mutate(
          client,
          "/lfg/" + post.id + "/requests/" + userId + "/decision",
          session,
          { decision: "accepted" },
        );
      await decide(first.id, sessions[1]!.cookies).expect(404);
      const outcomes = await Promise.all(people.map((user) => decide(user.id)));
      expect(outcomes.map((res) => res.status).sort()).toEqual([200, 409]);
      expect(outcomes.find((res) => res.status === 409)?.body.error.code).toBe(
        "CAPACITY_FULL",
      );
      expect(
        await prisma.lfgPost.findUnique({ where: { id: post.id } }),
      ).toMatchObject({ spotsFilledCount: 1, status: "full" });
      expect(
        await prisma.lfgRequest.count({
          where: { postId: post.id, status: "accepted" },
        }),
      ).toBe(1);
      expect(
        await prisma.auditLog.count({
          where: { entityId: { in: requests.map((res) => res.body.data.id) } },
        }),
      ).toBe(1);
      const profile = (
        await client.get("/api/v1/players/" + host.username).expect(200)
      ).body.data;
      expect(profile).toMatchObject({
        username: host.username,
        achievements: [],
        stats: { gamesBooked: 0, tournamentsPlayed: 0 },
      });
      expect(profile).not.toHaveProperty("email");
    } finally {
      await prisma.auditLog.deleteMany({ where: { actorId: { in: ids } } });
      await prisma.lfgRequest.deleteMany({ where: { userId: { in: ids } } });
      await prisma.lfgPost.deleteMany({ where: { authorId: host.id } });
      await prisma.refreshToken.deleteMany({ where: { userId: { in: ids } } });
      await prisma.user.deleteMany({ where: { id: { in: ids } } });
      await removeFixture(f);
    }
  },
  25_000,
);
