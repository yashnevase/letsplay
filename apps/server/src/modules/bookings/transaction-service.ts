/** Repeat only durable, idempotent booking transitions after transient contention. */
import { setTimeout as wait } from "node:timers/promises";
import { HOLD_RETRY_DELAYS_MS } from "../../constants/booking";
import { unitOfWork } from "../../lib/prisma";
import { bookingRepository, retryableBookingError } from "./repository";

const transaction = unitOfWork(bookingRepository);
type BookingTransaction = ReturnType<typeof bookingRepository>;

/** Keep retries outside the transaction so each attempt sees committed state. */
export async function bookingTransaction<Result>(
  work: (repo: BookingTransaction) => Promise<Result>,
): Promise<Result> {
  for (const delay of HOLD_RETRY_DELAYS_MS) {
    try {
      return await transaction(work);
    } catch (error) {
      if (!retryableBookingError(error)) throw error;
      await wait(delay);
    }
  }
  return transaction(work);
}
