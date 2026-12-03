/** Share atomic booking predicates across persistence operations that take the same row lock. */
import { BOOKING_STATUS } from "../constants/booking";
import type { DatabaseTransaction } from "./prisma";

const bookableResource = {
  isActive: true,
  venue: { status: "approved", deletedAt: null, city: { isActive: true } },
} as const;

/** Lock the venue first so status changes cannot overtake a reservation write. */
export function lockBookingVenue(db: DatabaseTransaction, resourceId: string) {
  return db.venue.updateMany({
    where: { resources: { some: { id: resourceId } } },
    data: { ratingCount: { increment: 0 } },
  });
}

/** Each caller samples the clock only after acquiring the booking lock. */
export function confirmHeld(db: DatabaseTransaction, id: string, now: Date) {
  return db.booking.updateMany({
    where: {
      id,
      status: BOOKING_STATUS.held,
      holdExpiresAt: { gt: now },
      startsAt: { gt: now },
      resource: bookableResource,
    },
    data: { status: BOOKING_STATUS.confirmed },
  });
}

/** Expire a single hold during settlement and release its occupancy only if it changed. */
export async function expireUnpayableHold(
  db: DatabaseTransaction,
  id: string,
  now: Date,
) {
  const changed = await db.booking.updateMany({
    where: {
      id,
      status: BOOKING_STATUS.held,
      OR: [
        { holdExpiresAt: { lte: now } },
        { startsAt: { lte: now } },
        { resource: { isNot: bookableResource } },
      ],
    },
    data: { status: BOOKING_STATUS.expired },
  });
  if (changed.count)
    await db.bookingSlot.deleteMany({ where: { bookingId: id } });
}
