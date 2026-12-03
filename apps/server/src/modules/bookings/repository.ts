/** Keep conditional writes and the database slot constraint in one persistence boundary. */
import { confirmHeld, lockBookingVenue } from "../../lib/booking-occupancy";
import { queueCancellationRefunds } from "../../lib/refund-persistence";
import { Prisma } from "@prisma/client";
import {
  BOOKING_STATUS,
  HOST_BLOCK,
  PLAYER_BOOKING,
} from "../../constants/booking";
import { prisma } from "../../lib/prisma";

const booking = {
  id: true,
  code: true,
  userId: true,
  resourceId: true,
  kind: true,
  status: true,
  startsAt: true,
  endsAt: true,
  holdExpiresAt: true,
  amountPaise: true,
  cancelledAt: true,
} as const;

export function bookingRepository(db: Prisma.TransactionClient = prisma) {
  return {
    lockVenue: (resourceId: string) => lockBookingVenue(db, resourceId),
    resource: (id: string, ownerId?: string) =>
      db.resource.findFirst({
        where: {
          id,
          isActive: true,
          venue: {
            ownerId,
            status: "approved",
            deletedAt: null,
            city: { isActive: true },
          },
        },
        select: {
          slotMinutes: true,
          opensAtMinutes: true,
          closesAtMinutes: true,
          basePricePaise: true,
          peakStartsAtMinutes: true,
          peakEndsAtMinutes: true,
          peakPricePaise: true,
        },
      }),
    replay: (userId: string, idempotencyKey: string) =>
      db.booking.findUnique({
        where: { userId_idempotencyKey: { userId, idempotencyKey } },
        select: booking,
      }),
    byId: (id: string) =>
      db.booking.findUnique({ where: { id }, select: booking }),
    auditBlock: (actorId: string, entityId: string) =>
      db.auditLog.create({
        data: {
          actorId,
          entityId,
          entityType: "booking",
          action: "booking:host-block",
          meta: {},
        },
      }),
    async reserve(
      data: {
        userId: string;
        resourceId: string;
        code: string;
        idempotencyKey: string;
        startsAt: Date;
        endsAt: Date;
        holdExpiresAt: Date | null;
        kind: typeof PLAYER_BOOKING | typeof HOST_BLOCK;
        status: string;
        amountPaise: number;
      },
      slots: Date[],
    ) {
      const result = await db.booking.create({
        data,
        select: booking,
      });
      await db.bookingSlot.createMany({
        data: slots.map((slotStart) => ({
          bookingId: result.id,
          resourceId: data.resourceId,
          slotStart,
        })),
      });
      return result;
    },
    // Acquire the booking row before taking the clock sample used for the transition.
    lockActive: (id: string, userId?: string) =>
      db.booking.updateMany({
        where: {
          id,
          userId,
          kind: userId ? PLAYER_BOOKING : undefined,
          status: { in: [BOOKING_STATUS.held, BOOKING_STATUS.confirmed] },
        },
        data: { amountPaise: { increment: 0 } },
      }),
    confirm: (id: string, now: Date) => confirmHeld(db, id, now),
    queueCancellationRefunds: (id: string) => queueCancellationRefunds(db, id),
    cancel: (id: string, userId: string, now: Date, cutoff: Date) =>
      db.booking.updateMany({
        where: {
          id,
          userId,
          kind: PLAYER_BOOKING,
          startsAt: { gte: cutoff, gt: now },
          OR: [
            { status: BOOKING_STATUS.confirmed },
            { status: BOOKING_STATUS.held, holdExpiresAt: { gt: now } },
          ],
        },
        data: { status: BOOKING_STATUS.cancelled, cancelledAt: now },
      }),
    release: (id: string) =>
      db.bookingSlot.deleteMany({ where: { bookingId: id } }),
    staleIds: (now: Date, limit: number) =>
      db.booking.findMany({
        where: { status: BOOKING_STATUS.held, holdExpiresAt: { lte: now } },
        orderBy: [{ holdExpiresAt: "asc" }, { id: "asc" }],
        take: limit,
        select: { id: true },
      }),
    async expire(
      now: Date,
      scope:
        { resourceId: string } | { resourceIds: string[] } | { ids: string[] },
    ) {
      const filter =
        "ids" in scope
          ? { id: { in: scope.ids } }
          : "resourceIds" in scope
            ? { resourceId: { in: scope.resourceIds } }
            : scope;
      const result = await db.booking.updateMany({
        where: {
          ...filter,
          status: BOOKING_STATUS.held,
          holdExpiresAt: { lte: now },
        },
        data: { status: BOOKING_STATUS.expired },
      });
      if (result.count > 0)
        await db.bookingSlot.deleteMany({
          where: { booking: { ...filter, status: BOOKING_STATUS.expired } },
        });
      return result.count;
    },
  };
}

const bookingConstraints = new Map([
  ["uq_booking_slots_resource_id_slot_start", "slot"],
  ["resource_id,slot_start", "slot"],
  ["uq_bookings_user_id_idempotency_key", "idempotency"],
  ["idempotency_key,user_id", "idempotency"],
] as const);

/** Separate slot arbitration from idempotency and unrelated database errors. */
export function bookingConflict(error: unknown) {
  if (
    !(error instanceof Prisma.PrismaClientKnownRequestError) ||
    error.code !== "P2002"
  )
    return;
  const target = error.meta?.target;
  const key = Array.isArray(target)
    ? [...target].sort().join(",")
    : String(target).split(".").at(-1);
  for (const [constraint, cause] of bookingConstraints) {
    if (key === constraint) return cause;
  }
}

/** These contention errors can be retried after Prisma rolls back the transaction. */
export function retryableBookingError(error: unknown) {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    ["P1008", "P2028", "P2034"].includes(error.code)
  );
}
