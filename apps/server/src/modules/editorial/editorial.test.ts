/** Verify targeted announcements and fixed home rails through the public API. */
import { expect, it } from "vitest";
import { prisma } from "../../lib/prisma";
import {
  createUser,
  login,
  mutate,
  requiresDatabase,
  uniqueEmail,
} from "../auth/auth.test-support";
import { withTournament } from "../schedules/schedule.test-support";
it.runIf(requiresDatabase)(
  "keeps scoped announcements out of the global feed and hides private tournaments",
  () =>
    withTournament(async (f) => {
      const admin = await createUser(uniqueEmail(), "admin");
      const ids = [f.owner.id, admin.id];
      try {
        const staff = await login(f.client, admin.email);
        const base = {
          title: "Fixture update",
          body: "Bring a racket",
          isPinned: true,
          startsAt: "2020-01-01T00:00:00Z",
        };
        await mutate(f.client, "/manage/announcements", f.cookies, base).expect(
          403,
        );
        const created = (
          await mutate(f.client, "/manage/announcements", f.cookies, {
            ...base,
            scope: "venue",
            targetId: f.tournament.venueId,
          }).expect(201)
        ).body.data;
        await mutate(
          f.client,
          "/manage/announcements/" + created.id,
          f.cookies,
          { title: "Updated venue notice" },
          "patch",
        ).expect(200);
        const staffNotice = (
          await mutate(f.client, "/admin/announcements", staff.cookies, {
            ...base,
            scope: "venue",
            targetId: f.tournament.venueId,
          }).expect(201)
        ).body.data;
        await mutate(
          f.client,
          "/manage/announcements/" + staffNotice.id,
          f.cookies,
          { isPinned: false },
          "patch",
        ).expect(404);
        const global = (
          await mutate(
            f.client,
            "/admin/announcements",
            staff.cookies,
            base,
          ).expect(201)
        ).body.data;
        await prisma.tournament.update({
          where: { id: f.tournament.id },
          data: { status: "scheduled", isPrivate: true },
        });
        await mutate(f.client, "/manage/announcements", f.cookies, {
          ...base,
          scope: "tournament",
          targetId: f.tournament.id,
        }).expect(201);
        const visible = (
          await f.client.get("/api/v1/announcements").expect(200)
        ).body.data;
        expect(visible.map((item: { id: string }) => item.id)).toContain(
          global.id,
        );
        expect(visible.map((item: { id: string }) => item.id)).not.toContain(
          created.id,
        );
        expect(
          (
            await f.client
              .get("/api/v1/announcements")
              .query({ scope: "venue", targetId: f.tournament.venueId })
              .expect(200)
          ).body.data,
        ).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              id: created.id,
              title: "Updated venue notice",
              isPinned: true,
            }),
          ]),
        );
        await f.client
          .get("/api/v1/announcements")
          .query({ scope: "tournament", targetId: f.tournament.id })
          .expect(404);
        const home = (await f.client.get("/api/v1/home").expect(200)).body.data;
        expect(home).toMatchObject({
          banners: expect.any(Array),
          tonight: expect.any(Array),
          trendingVenues: expect.any(Array),
          openGames: expect.any(Array),
          upcomingTournaments: expect.any(Array),
        });
        expect(home.upcomingTournaments).not.toContainEqual(
          expect.objectContaining({ id: f.tournament.id }),
        );
        expect(home.pinnedAnnouncements).toContainEqual(
          expect.objectContaining({ id: global.id }),
        );
      } finally {
        await prisma.announcement.deleteMany({
          where: { createdById: { in: ids } },
        });
        await prisma.auditLog.deleteMany({
          where: { actorId: { in: ids }, entityType: "announcement" },
        });
        await prisma.refreshToken.deleteMany({ where: { userId: admin.id } });
        await prisma.user.delete({ where: { id: admin.id } });
      }
    }),
  25_000,
);
