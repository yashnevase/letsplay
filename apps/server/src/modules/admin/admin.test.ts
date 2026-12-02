/** Verify staff boundaries, session revocation and atomic mutation audit. */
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
  "restricts role changes and banner edits and audits staff writes",
  async () => {
    const f = await catalogFixture();
    const [superAdmin, admin, user] = await Promise.all([
      createUser(uniqueEmail(), "super_admin"),
      createUser(uniqueEmail(), "admin"),
      createUser(uniqueEmail()),
    ]);
    const ids = [superAdmin.id, admin.id, user.id];
    const client = api();
    let bannerId: string | undefined;
    try {
      const [root, staff, member] = await Promise.all(
        [superAdmin, admin, user].map((row) => login(client, row.email)),
      );
      await client.get("/api/v1/admin/overview").expect(401);
      const getAudit = (cookies: Record<string, string>) =>
        client.get("/api/v1/admin/audit").set(
          "Cookie",
          Object.entries(cookies)
            .map(([key, value]) => key + "=" + value)
            .join("; "),
        );
      await getAudit(member!.cookies).expect(403);
      await getAudit(staff!.cookies).expect(200);
      const patch = (cookies: Record<string, string>, body: object) =>
        mutate(client, "/admin/users/" + user.id, cookies, body, "patch");
      await patch(staff!.cookies, { role: "admin" }).expect(403);
      await patch(root!.cookies, { role: "super_admin" }).expect(400);
      await patch(root!.cookies, { role: "organizer" }).expect(200);
      await client
        .get("/api/v1/me")
        .set(
          "Cookie",
          Object.entries(member!.cookies)
            .map(([key, value]) => key + "=" + value)
            .join("; "),
        )
        .expect(401);
      await mutate(
        client,
        "/admin/venues/" + f.venue.id + "/status",
        staff!.cookies,
        { status: "suspended" },
        "patch",
      ).expect(200);
      const banner = {
        title: "Fixture banner",
        imageUrl: "/images/demo-court.svg",
        linkUrl: "/venues",
        sortOrder: 0,
      };
      await mutate(client, "/admin/banners", staff!.cookies, banner).expect(
        403,
      );
      bannerId = (
        await mutate(client, "/admin/banners", root!.cookies, banner).expect(
          201,
        )
      ).body.data.id;
      const edited = await mutate(
        client,
        "/admin/banners/" + bannerId,
        root!.cookies,
        { isActive: false },
        "patch",
      ).expect(200);
      expect(edited.body.data).toMatchObject({
        title: banner.title,
        isActive: false,
      });
      const log = await prisma.auditLog.findMany({
        where: { actorId: { in: ids } },
        select: { action: true },
      });
      expect(log.map((row) => row.action).sort()).toEqual([
        "banner:create",
        "banner:update",
        "user:access",
        "venue:status",
      ]);
    } finally {
      if (bannerId) await prisma.banner.deleteMany({ where: { id: bannerId } });
      await prisma.auditLog.deleteMany({ where: { actorId: { in: ids } } });
      await prisma.organizerLimit.deleteMany({ where: { userId: user.id } });
      await prisma.refreshToken.deleteMany({ where: { userId: { in: ids } } });
      await prisma.user.deleteMany({ where: { id: { in: ids } } });
      await removeFixture(f);
    }
  },
  25_000,
);
