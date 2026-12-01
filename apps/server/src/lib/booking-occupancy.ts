/** Share atomic booking predicates across persistence operations that take the same row lock. */
import { BOOKING_STATUS } from "../constants/booking";
import type { DatabaseTransaction } from "./prisma";

/** Each caller samples the clock only after acquiring the booking lock. */
export function confirmHeld(db: DatabaseTransaction, id: string, now: Date) {
  return db.booking.updateMany({
    where: {
      id,
      status: BOOKING_STATUS.held,
      holdExpiresAt: { gt: now },
      startsAt: { gt: now },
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
      OR: [{ holdExpiresAt: { lte: now } }, { startsAt: { lte: now } }],
    },
    data: { status: BOOKING_STATUS.expired },
  });
  if (changed.count)
    await db.bookingSlot.deleteMany({ where: { bookingId: id } });
}
