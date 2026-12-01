/** Staff scope, organizer approval and limit enforcement use real transactions. */
import { afterAll, expect, it } from "vitest";
import { prisma } from "../../lib/prisma";
import {
  api,
  createUser,
  login,
  mutate,
  requiresDatabase,
  sessionCookies,
  uniqueEmail,
} from "../auth/auth.test-support";

afterAll(() => prisma.$disconnect());

it.runIf(requiresDatabase)(
  "scopes private applications and grants organizer access only after staff approval",
  async () => {
    const client = api();
    const applicant = await createUser(uniqueEmail());
    const stranger = await createUser(uniqueEmail());
    const reviewer = await createUser(uniqueEmail(), "admin");
    const { cookies } = await login(client, applicant.email);
    const { cookies: other } = await login(client, stranger.email);
    const { cookies: staff } = await login(client, reviewer.email);
    const data = {
      orgName: "Demo League",
      message: "We run a local competition.",
    };
    await mutate(client, "/organizers/apply", {}, data).expect(401);
    const application = await mutate(
      client,
      "/organizers/apply",
      cookies,
      data,
    ).expect(201);
    await mutate(client, "/organizers/apply", cookies, data).expect(409);
    const path = "/admin/organizer-applications/" + application.body.data.id;
    const own = await client
      .get("/api/v1/organizers/application")
      .set("Cookie", "lp_at=" + other.lp_at)
      .expect(200);
    expect(own.body.data).toBeNull();
    await client
      .get("/api/v1" + path)
      .set("Cookie", "lp_at=" + other.lp_at)
      .expect(403);
    await client
      .get("/api/v1" + path)
      .set("Cookie", "lp_at=" + staff.lp_at)
      .expect(200);
    await mutate(
      client,
      path,
      other,
      { decision: "approved", note: "OK" },
      "patch",
    ).expect(403);
    await mutate(
      client,
      path,
      staff,
      { decision: "approved", note: "OK" },
      "patch",
    ).expect(200);
    await mutate(
      client,
      path,
      staff,
      { decision: "approved", note: "OK" },
      "patch",
    ).expect(409);
    await client
      .get("/api/v1/me")
      .set("Cookie", "lp_at=" + cookies.lp_at)
      .expect(401);
    const refreshed = sessionCookies(
      await mutate(client, "/auth/refresh", cookies).expect(200),
    );
    const permissions = await client
      .get("/api/v1/me/permissions")
      .set("Cookie", "lp_at=" + refreshed.lp_at)
      .expect(200);
    expect(permissions.body.data).toMatchObject({ role: "organizer" });
    expect(permissions.body.data.permissions).toContain("venue:create");
    expect(
      await prisma.auditLog.count({
        where: { actorId: reviewer.id, action: "organizer:decision" },
      }),
    ).toBe(1);
    expect(
      await prisma.emailOutbox.count({
        where: { to: applicant.email, template: "organizer_decision" },
      }),
    ).toBe(1);

    const city = await prisma.city.create({
      data: { slug: uniqueEmail(), name: "Fixture", state: "Fixture" },
    });
    await prisma.venue.create({
      data: {
        ownerId: applicant.id,
        cityId: city.id,
        name: "Fixture",
        slug: uniqueEmail(),
        description: "Fixture",
        address: "Fixture",
        coverUrl: "/test",
        amenities: [],
      },
    });
    const limitPath = "/admin/organizers/" + applicant.id + "/limits";
    const limits = {
      maxVenuesCount: 0,
      maxActiveTournamentsCount: 3,
      maxTeamsPerTournamentCount: 64,
    };
    await mutate(client, limitPath, other, limits, "patch").expect(403);
    await mutate(
      client,
      "/admin/organizers/" + stranger.id + "/limits",
      staff,
      limits,
      "patch",
    ).expect(404);
    const rejected = await mutate(
      client,
      limitPath,
      staff,
      limits,
      "patch",
    ).expect(409);
    expect(rejected.body.error.code).toBe("LIMIT_REACHED");
    await mutate(
      client,
      limitPath,
      staff,
      { ...limits, maxVenuesCount: 1 },
      "patch",
    ).expect(200);
  },
);
