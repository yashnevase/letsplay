/** Expose the booking lifecycle and keep confirmation available only to trusted services. */
import { env } from "../../config/env";
import {
  BOOKING_STATUS,
  HOST_BLOCK,
  HOLD_SWEEP_BATCH,
  PLAYER_BOOKING,
} from "../../constants/booking";
import { MINUTE_MS } from "../../constants/discovery";
import { AppError } from "../../lib/app-error";
import { requireOwned } from "../../lib/ownership";
import { createHold } from "./hold-service";
import { bookingRepository } from "./repository";
import type { HoldInput } from "./schema";
import { processCancellationRefunds } from "../payments/refund-service";
import { bookingTransaction } from "./transaction-service";

const read = bookingRepository();
const cutoffMs = env.CANCEL_CUTOFF_HOURS * 60 * MINUTE_MS;
const missing = () => new AppError("NOT_FOUND", 404, "Booking not found");
const lostHold = () =>
  new AppError("HOLD_EXPIRED", 409, "Booking hold is no longer active");

/** Create a lifecycle service whose clock can be controlled in boundary tests. */
export function createBookingService(clock = () => new Date()) {
  return {
    hold: (userId: string, input: HoldInput, key: string) =>
      createHold(userId, input, key, clock),
    block: (ownerId: string, input: HoldInput, key: string) =>
      createHold(ownerId, input, key, clock, HOST_BLOCK),
    releaseBlock: (id: string, ownerId: string) =>
      bookingTransaction(async (repo) => {
        const changed = await repo.cancelBlock(id, ownerId, clock());
        const booking = await repo.ownedBlock(id, ownerId);
        if (!booking) throw missing();
        if (changed.count) {
          await repo.release(id);
          await repo.auditRelease(ownerId, id);
        }
        if (booking.status !== BOOKING_STATUS.cancelled)
          throw new AppError("INVALID_STATE", 409, "Block has already started");
        return booking;
      }),
    /** Only call after trusted settlement. The player API cannot confirm its own hold. */
    confirm: (id: string) =>
      bookingTransaction(async (repo) => {
        await repo.lockActive(id);
        const confirmed = await repo.confirm(id, clock());
        const booking = await repo.byId(id);
        if (!booking) throw missing();
        if (confirmed.count || booking.status === BOOKING_STATUS.confirmed)
          return booking;
        throw lostHold();
      }),
    /** Release the caller's slots atomically, preserving an auditable cancelled record. */
    async cancel(id: string, userId: string) {
      const outcome = await bookingTransaction(async (repo) => {
        await repo.lockActive(id, userId);
        const now = clock();
        const result = await repo.cancel(
          id,
          userId,
          now,
          new Date(now.getTime() + cutoffMs),
        );
        const booking = requireOwned(await repo.byId(id), userId);
        if (booking.kind !== PLAYER_BOOKING) throw missing();
        if (result.count) {
          await repo.release(id);
          const refunds = await repo.queueCancellationRefunds(id);
          return { booking, refunds };
        }
        if (booking.status === BOOKING_STATUS.cancelled)
          return { booking, refunds: [] };
        if (
          booking.status === BOOKING_STATUS.expired ||
          (booking.status === BOOKING_STATUS.held &&
            booking.holdExpiresAt &&
            booking.holdExpiresAt <= now)
        )
          throw lostHold();
        throw new AppError(
          "INVALID_STATE",
          409,
          "Cancellation cutoff has passed",
        );
      });
      await processCancellationRefunds(
        outcome.refunds.map((refund) => refund.id),
      );
      return outcome.booking;
    },
    /** Discover a bounded batch, then expire only rows still eligible when the write runs. */
    async sweep() {
      const now = clock();
      const candidates = await read.staleIds(now, HOLD_SWEEP_BATCH);
      if (candidates.length === 0) return 0;
      return bookingTransaction((repo) =>
        repo.expire(now, { ids: candidates.map((row) => row.id) }),
      );
    },
  };
}

export const bookingService = createBookingService();
