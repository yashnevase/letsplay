/** Lock payables before payment rows so settlement, expiry and cancellation serialize consistently. */
import { BOOKING_STATUS } from "../../../constants/booking";
import { REGISTRATION_OPEN } from "../../../constants/schedule";
import {
  confirmHeld,
  expireUnpayableHold,
  lockBookingVenue,
} from "../../../lib/booking-occupancy";
import type { DatabaseTransaction } from "../../../lib/prisma";

const pending = "pending_payment";
export type PayableLock =
  | { purpose: "booking"; refId: string; resourceId: string }
  | { purpose: "registration"; refId: string; tournamentId: string };

const openTournament = { status: REGISTRATION_OPEN, deletedAt: null };

export function payableRepository(db: DatabaseTransaction) {
  return {
    lock: async (target: PayableLock) => {
      if (target.purpose === "booking") {
        await lockBookingVenue(db, target.resourceId);
        await db.booking.updateMany({
          where: { id: target.refId },
          data: { amountPaise: { increment: 0 } },
        });
      } else {
        // Schedule publication and registration settlement take the tournament lock first.
        await db.tournament.updateMany({
          where: { id: target.tournamentId },
          data: { registeredCount: { increment: 0 } },
        });
        await db.registration.updateMany({
          where: { id: target.refId, tournamentId: target.tournamentId },
          data: { updatedAt: new Date() },
        });
      }
    },
    booking: (id: string) =>
      db.booking.findUnique({
        where: { id },
        select: {
          id: true,
          resourceId: true,
          status: true,
          startsAt: true,
          holdExpiresAt: true,
          userId: true,
          amountPaise: true,
          code: true,
          resource: {
            select: {
              isActive: true,
              venue: {
                select: {
                  status: true,
                  deletedAt: true,
                  city: { select: { isActive: true } },
                },
              },
            },
          },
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
          tournament: {
            select: { entryFeePaise: true, status: true, deletedAt: true },
          },
        },
      }),
    confirmBooking: (id: string, now: Date) => confirmHeld(db, id, now),
    expireBooking: (id: string, now: Date) => expireUnpayableHold(db, id, now),
    confirmRegistration: (id: string, now: Date) =>
      db.registration.updateMany({
        where: {
          id,
          status: pending,
          expiresAt: { gt: now },
          tournament: openTournament,
        },
        data: { status: BOOKING_STATUS.confirmed },
      }),
    async expireRegistration(id: string, tournamentId: string, now: Date) {
      const changed = await db.registration.updateMany({
        where: {
          id,
          status: pending,
          OR: [
            { expiresAt: { lte: now } },
            { tournament: { isNot: openTournament } },
          ],
        },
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
