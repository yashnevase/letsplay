/** Read scoped scheduling facts in batches and reserve matches within the caller's transaction. */
import { Prisma } from "@prisma/client";
import { BOOKING_STATUS } from "../../constants/booking";
import {
  MATCH_STATUS,
  MAX_SCHEDULE_COURTS,
  MAX_SCHEDULE_OCCUPANCY,
  TOURNAMENT_MATCH,
} from "../../constants/schedule";
import { prisma } from "../../lib/prisma";
import { publicationVenueRepository } from "./venues/repository";
import {
  bookingConflict,
  bookingRepository,
  retryableBookingError,
} from "../bookings/repository";

const matchFields = {
  id: true,
  round: true,
  homeRegistrationId: true,
  awayRegistrationId: true,
  homeSourceMatchId: true,
  awaySourceMatchId: true,
  resourceId: true,
  startsAt: true,
  endsAt: true,
  status: true,
  isPinned: true,
  homeScore: true,
  awayScore: true,
  bookingId: true,
} as const;

export function scheduleRepository(db: Prisma.TransactionClient = prisma) {
  return {
    ...publicationVenueRepository(db),
    lock: (id: string, ownerId?: string) =>
      db.tournament.updateMany({
        where: { id, ownerId, deletedAt: null },
        data: { registeredCount: { increment: 0 } },
      }),
    tournament: (id: string, ownerId?: string) =>
      db.tournament.findFirst({
        where: { id, deletedAt: null, ownerId },
        select: {
          id: true,
          ownerId: true,
          sportId: true,
          venueId: true,
          format: true,
          startsOn: true,
          endsOn: true,
          matchMinutes: true,
          restMinutes: true,
          status: true,
          matches: {
            where: { status: { not: MATCH_STATUS.cancelled } },
            orderBy: { id: "asc" },
            select: matchFields,
          },
        },
      }),
    teams: (id: string) =>
      db.registration.findMany({
        where: { tournamentId: id, status: "confirmed" },
        select: { id: true, unavailable: true },
        orderBy: { id: "asc" },
      }),
    pendingRegistration: (id: string, now: Date) =>
      db.registration.findFirst({
        where: {
          tournamentId: id,
          status: "pending_payment",
          expiresAt: { gt: now },
        },
        select: { id: true },
      }),
    resources: (
      tournament: { ownerId: string; venueId: string | null; sportId: string },
      existing: string[],
    ) =>
      db.resource.findMany({
        take: MAX_SCHEDULE_COURTS + 1,
        where: {
          OR: [
            {
              isActive: true,
              sportId: tournament.sportId,
              venueId: tournament.venueId ?? undefined,
              venue: {
                ownerId: tournament.ownerId,
                status: "approved",
                deletedAt: null,
                city: { isActive: true },
              },
            },
            { id: { in: existing } },
          ],
        },
        select: {
          id: true,
          sportId: true,
          slotMinutes: true,
          opensAtMinutes: true,
          closesAtMinutes: true,
          isActive: true,
          venue: {
            select: {
              id: true,
              ownerId: true,
              status: true,
              deletedAt: true,
              city: { select: { isActive: true } },
            },
          },
        },
        orderBy: { id: "asc" },
      }),
    occupied: (
      resources: string[],
      ownBookings: string[],
      start: Date,
      end: Date,
      now: Date,
    ) =>
      db.bookingSlot.findMany({
        take: MAX_SCHEDULE_OCCUPANCY + 1,
        where: {
          resourceId: { in: resources },
          bookingId: { notIn: ownBookings },
          slotStart: { gte: start, lt: end },
          booking: {
            OR: [
              { status: BOOKING_STATUS.confirmed },
              { status: BOOKING_STATUS.held, holdExpiresAt: { gt: now } },
            ],
          },
        },
        select: { resourceId: true, slotStart: true },
      }),
    expireHolds: (resourceIds: string[], now: Date) =>
      bookingRepository(db).expire(now, { resourceIds }),
    async releaseReservations(ids: string[], now: Date) {
      const changed = await db.booking.updateMany({
        where: {
          id: { in: ids },
          kind: TOURNAMENT_MATCH,
          status: BOOKING_STATUS.confirmed,
        },
        data: { status: BOOKING_STATUS.cancelled, cancelledAt: now },
      });
      await db.bookingSlot.deleteMany({
        where: { bookingId: { in: ids }, booking: { kind: TOURNAMENT_MATCH } },
      });
      return changed.count;
    },
    insertMatches: (rows: Prisma.MatchCreateManyInput[]) =>
      db.match.createMany({ data: rows }),
    reserveBookings: (rows: Prisma.BookingCreateManyInput[]) =>
      db.booking.createMany({ data: rows }),
    reserveSlots: (rows: Prisma.BookingSlotCreateManyInput[]) =>
      db.bookingSlot.createMany({ data: rows }),
    updateMatch: (id: string, data: Prisma.MatchUncheckedUpdateInput) =>
      db.match.update({ where: { id }, data }),
    setScheduled: (id: string) =>
      db.tournament.update({ where: { id }, data: { status: "scheduled" } }),
    audit: (actorId: string, id: string, changed: number, total: number) =>
      db.auditLog.create({
        data: {
          actorId,
          action: "tournament:schedule:publish",
          entityType: "tournament",
          entityId: id,
          meta: { changed, total },
        },
      }),
  };
}

export type ScheduleRepository = ReturnType<typeof scheduleRepository>;
export type TournamentFacts = NonNullable<
  Awaited<ReturnType<ScheduleRepository["tournament"]>>
>;
export type ResourceFacts = Awaited<
  ReturnType<ScheduleRepository["resources"]>
>[number];

/** Map only the booking-slot unique violation to an availability conflict. */
export function isSlotConflict(error: unknown) {
  return bookingConflict(error) === "slot";
}

export const retryableScheduleError = retryableBookingError;
