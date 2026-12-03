/** Ticket and hold read models never expose another buyer's booking. */
import { expect, it } from "vitest";
import { prisma } from "../../../lib/prisma";
import {
  login,
  createUser,
  requiresDatabase,
  uniqueEmail,
} from "../../auth/auth.test-support";
import { withTournament } from "../../schedules/schedule.test-support";
const headers = (cookies: Record<string, string>) =>
  Object.entries(cookies)
    .map(([k, v]) => k + "=" + v)
    .join("; ");
it.runIf(requiresDatabase)(
  "scopes tickets and checkout review to the buyer",
  () =>
    withTournament(async (f) => {
      const other = await createUser(uniqueEmail());
      try {
        const outsider = await login(f.client, other.email);
        const start = Date.parse("2099-02-01T00:30:00Z");
        const hold = await f.hold({
          id: "fixture",
          round: 1,
          resourceId: f.court.id,
          homeTeamId: null,
          awayTeamId: null,
          start,
          end: start + 1_800_000,
        });
        const path = "/api/v1/bookings/" + hold.code;
        await f.client.get(path).expect(401);
        await f.client
          .get(path)
          .set("Cookie", headers(outsider.cookies))
          .expect(404);
        await f.client
          .get("/api/v1/bookings/holds/" + hold.id)
          .set("Cookie", headers(outsider.cookies))
          .expect(404);
        const ticket = await f.client
          .get(path)
          .set("Cookie", headers(f.cookies))
          .expect(200);
        expect(ticket.body.data).toMatchObject({
          code: hold.code,
          resource: { name: "Court Two" },
        });
        await f.client
          .get("/api/v1/bookings/holds/not-a-key")
          .set("Cookie", headers(f.cookies))
          .expect(400);
      } finally {
        await prisma.refreshToken.deleteMany({ where: { userId: other.id } });
        await prisma.user.delete({ where: { id: other.id } });
      }
    }),
  15_000,
);
