/** Lock payables before payment rows so settlement, expiry and cancellation serialize consistently. */
import { BOOKING_STATUS } from "../../../constants/booking";
import {
  confirmHeld,
  expireUnpayableHold,
} from "../../../lib/booking-occupancy";
import type { DatabaseTransaction } from "../../../lib/prisma";

const pending = "pending_payment";
export type PayableRef = { purpose: "booking" | "registration"; refId: string };

export function payableRepository(db: DatabaseTransaction) {
  return {
    lock: async ({ purpose, refId }: PayableRef) => {
      if (purpose === "booking") {
        await db.booking.updateMany({
          where: { id: refId },
          data: { amountPaise: { increment: 0 } },
        });
      } else {
        await db.registration.updateMany({
          where: { id: refId },
          data: { updatedAt: new Date() },
        });
      }
    },
    booking: (id: string) =>
      db.booking.findUnique({
        where: { id },
        select: {
          id: true,
          status: true,
          startsAt: true,
          holdExpiresAt: true,
          userId: true,
          amountPaise: true,
          code: true,
          user: { select: { email: true } },
        },
      }),
    registration: (id: string) =>
      db.registration.findUnique({
        where: { id },
        select: {
          id: true,
          userId: true,
          status: true,
          expiresAt: true,
          tournamentId: true,
          tournament: { select: { entryFeePaise: true } },
        },
      }),
    confirmBooking: (id: string, now: Date) => confirmHeld(db, id, now),
    expireBooking: (id: string, now: Date) => expireUnpayableHold(db, id, now),
    confirmRegistration: (id: string, now: Date) =>
      db.registration.updateMany({
        where: { id, status: pending, expiresAt: { gt: now } },
        data: { status: BOOKING_STATUS.confirmed },
      }),
    async expireRegistration(id: string, tournamentId: string, now: Date) {
      const changed = await db.registration.updateMany({
        where: { id, status: pending, expiresAt: { lte: now } },
        data: { status: BOOKING_STATUS.expired },
      });
      if (changed.count)
        await db.tournament.updateMany({
          where: { id: tournamentId, registeredCount: { gt: 0 } },
          data: { registeredCount: { decrement: 1 } },
        });
    },
  };
}
