/** Create a real, isolated tournament and inspect the published booking invariants. */
import { randomUUID } from "node:crypto";
import type { Match, MatchMove, Violation } from "@letsplay/scheduler";
import { hashPassword } from "../../lib/credentials";
import { prisma } from "../../lib/prisma";
import { api, login, mutate, password } from "../auth/auth.test-support";
import { bookingService } from "../bookings/service";
import {
  catalogFixture,
  removeFixture,
} from "../discovery/catalog.test-support";
import type { PublishInput } from "./schema";

export type Draft = PublishInput & { warnings: Violation[] };
export type RepairDraft = Draft & {
  moved: MatchMove[];
  unchanged: number;
  violations: Violation[];
};

export function publishPayload({ revision, schedule, disruption }: Draft) {
  return { revision, schedule, disruption };
}

export async function tournamentFixture(format = "round_robin") {
  const fixture = await catalogFixture();
  const owner = await prisma.user.update({
    where: { id: fixture.owner.id },
    data: {
      role: "organizer",
      isEmailVerified: true,
      passwordHash: await hashPassword(password),
    },
  });
  const court = await prisma.resource.create({
    data: {
      sportId: fixture.sport.id,
      venueId: fixture.venue.id,
      name: "Court Two",
      slug: "court-two",
      slotMinutes: 30,
      opensAtMinutes: 360,
      closesAtMinutes: 480,
      basePricePaise: 50_000,
    },
  });
  const tournament = await prisma.tournament.create({
    data: {
      ownerId: owner.id,
      sportId: fixture.sport.id,
      venueId: fixture.venue.id,
      name: "Fixture tournament",
      slug: "tournament-" + randomUUID(),
      format,
      entryFeePaise: 0,
      maxTeamsCount: 4,
      registeredCount: 4,
      startsOn: new Date("2099-02-01T00:00:00Z"),
      endsOn: new Date("2099-02-04T00:00:00Z"),
      rules: "Fixture rules",
      coverUrl: "",
      matchMinutes: 60,
      restMinutes: 30,
    },
  });
  await prisma.registration.createMany({
    data: Array.from({ length: 4 }, (_, index) => ({
      tournamentId: tournament.id,
      userId: owner.id,
      teamName: "Team " + index,
      status: "confirmed",
      unavailable: [],
    })),
  });
  const client = api();
  const { cookies } = await login(client, owner.email);
  const path = "/manage/tournaments/" + tournament.id + "/schedule/";

  async function generate() {
    const response = await mutate(client, path + "generate", cookies, {
      seed: 5,
    }).expect(200);
    return response.body.data as Draft;
  }

  async function snapshot() {
    return prisma.match.findMany({
      where: { tournamentId: tournament.id },
      orderBy: { id: "asc" },
      include: {
        booking: { include: { slots: { orderBy: { slotStart: "asc" } } } },
        bookingHistory: { orderBy: { id: "asc" } },
      },
    });
  }

  async function hold(match: Match) {
    return (
      await bookingService.hold(
        owner.id,
        {
          resourceId: match.resourceId,
          startsAt: new Date(match.start),
          endsAt: new Date(match.end),
        },
        randomUUID(),
      )
    ).booking;
  }

  async function cleanup() {
    await prisma.$transaction([
      prisma.auditLog.deleteMany({ where: { entityId: tournament.id } }),
      prisma.auditLog.deleteMany({
        where: { actorId: owner.id, entityType: "booking" },
      }),
      prisma.achievement.deleteMany({ where: { tournamentId: tournament.id } }),
      prisma.payment.deleteMany({
        where: { registration: { tournamentId: tournament.id } },
      }),
      prisma.bookingSlot.deleteMany({
        where: { booking: { userId: owner.id } },
      }),
      prisma.match.updateMany({
        where: { tournamentId: tournament.id },
        data: {
          bookingId: null,
          homeSourceMatchId: null,
          awaySourceMatchId: null,
        },
      }),
      prisma.booking.deleteMany({ where: { userId: owner.id } }),
      prisma.match.deleteMany({ where: { tournamentId: tournament.id } }),
      prisma.registration.deleteMany({
        where: { tournamentId: tournament.id },
      }),
      prisma.tournament.delete({ where: { id: tournament.id } }),
      prisma.refreshToken.deleteMany({ where: { userId: owner.id } }),
    ]);
    await removeFixture(fixture);
  }

  return {
    client,
    cookies,
    court,
    path,
    tournament,
    owner,
    generate,
    snapshot,
    hold,
    cleanup,
    post: (operation: string, body: object) =>
      mutate(client, path + operation, cookies, body),
  };
}

export async function withTournament(
  work: (
    fixture: Awaited<ReturnType<typeof tournamentFixture>>,
  ) => Promise<void>,
  format?: string,
) {
  const fixture = await tournamentFixture(format);
  try {
    await work(fixture);
  } finally {
    await fixture.cleanup();
  }
}
