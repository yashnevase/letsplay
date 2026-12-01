/** Demo bookings acquire the same database slot locks as future app booking writes. */
import type { Prisma } from "@prisma/client";
import { demoCoverUrl } from "./catalog";

const minute = 60_000;
const day = 24 * 60 * minute;

/** Pick an upcoming evening on the venue's local slot grid (Asia/Kolkata). */
export function nextDemoEvening(now: Date) {
  const utcDay = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  return new Date(utcDay + day + 12.5 * 60 * minute);
}

/** Register sixteen demo teams without pre-populating an actual schedule. */
export async function seedTournament(
  tx: Prisma.TransactionClient,
  refs: { ownerId: string; playerId: string; venueId: string; sportId: string },
  startsAt: Date,
) {
  const slug = "bengaluru-five-a-side-cup";
  const teams = Array.from({ length: 16 }, (_, index) => ({
    userId: refs.playerId,
    teamName: `Demo Team ${String(index + 1).padStart(2, "0")}`,
    status: "confirmed",
    unavailable: [],
  }));
  const tournament = await tx.tournament.upsert({
    where: { slug },
    create: {
      ownerId: refs.ownerId,
      venueId: refs.venueId,
      sportId: refs.sportId,
      slug,
      name: "Bengaluru Five-a-Side Cup",
      format: "round_robin",
      status: "draft",
      maxTeamsCount: teams.length,
      entryFeePaise: 120_000,
      registeredCount: teams.length,
      startsOn: new Date(startsAt.getTime() + 6 * day),
      endsOn: new Date(startsAt.getTime() + 7 * day),
      rules: "Five players per side. Round-robin group play.",
      coverUrl: demoCoverUrl,
      matchMinutes: 60,
      restMinutes: 90,
      registrations: { create: teams },
    },
    update: {},
  });
  return tournament.id;
}

/** Create each sample booking and its occupied slot in a single nested write. */
export async function seedBookings(
  tx: Prisma.TransactionClient,
  refs: {
    ownerId: string;
    playerId: string;
    secondPlayerId: string;
    resourceId: string;
    slotMinutes: number;
  },
  now: Date,
  evening: Date,
) {
  const bookings = [
    {
      code: "DEMO-HOLD",
      userId: refs.playerId,
      kind: "player",
      status: "held",
      amountPaise: 80_000,
      holdExpiresAt: new Date(now.getTime() + 5 * minute),
    },
    {
      code: "DEMO-CONFIRMED",
      userId: refs.secondPlayerId,
      kind: "player",
      status: "confirmed",
      amountPaise: 80_000,
    },
    {
      code: "DEMO-WALKIN",
      userId: refs.ownerId,
      kind: "blocked_by_host",
      status: "confirmed",
      amountPaise: 0,
    },
  ];
  for (const [index, booking] of bookings.entries()) {
    const duration = refs.slotMinutes * minute;
    const startsAt = new Date(evening.getTime() + index * duration);
    await tx.booking.upsert({
      where: { code: booking.code },
      create: {
        ...booking,
        resourceId: refs.resourceId,
        startsAt,
        endsAt: new Date(startsAt.getTime() + duration),
        slots: { create: { slotStart: startsAt } },
      },
      update: {},
    });
  }
}
