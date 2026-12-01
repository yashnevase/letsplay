/** Acquire occupancy by inserting database locks and recover scoped idempotent replays. */
import { env } from "../../config/env";
import { MINUTE_MS } from "../../constants/discovery";
import { AppError } from "../../lib/app-error";
import { createId } from "../../lib/ids";
import { nearbyAlternatives } from "./alternatives";
import { bookingInterval } from "./interval";
import { bookingConflict, bookingRepository } from "./repository";
import type { HoldInput } from "./schema";
import { bookingTransaction } from "./transaction-service";

const read = bookingRepository();
type Reservation = NonNullable<Awaited<ReturnType<typeof read.replay>>>;

function replay(booking: Reservation, input: HoldInput) {
  if (
    booking.resourceId !== input.resourceId ||
    booking.startsAt.getTime() !== input.startsAt.getTime() ||
    booking.endsAt.getTime() !== input.endsAt.getTime()
  ) {
    throw new AppError(
      "CONFLICT",
      409,
      "Idempotency key already used for a different hold",
    );
  }
  return { booking, created: false };
}

export async function createHold(
  userId: string,
  input: HoldInput,
  key: string,
  clock: () => Date,
) {
  const previous = await read.replay(userId, key);
  if (previous) return replay(previous, input);
  try {
    return await bookingTransaction(async (repo) => {
      await repo.expire(clock(), { resourceId: input.resourceId });
      const existing = await repo.replay(userId, key);
      if (existing) return replay(existing, input);
      const resource = await repo.resource(input.resourceId);
      if (!resource) throw new AppError("NOT_FOUND", 404, "Resource not found");
      const now = clock();
      const { slots, amountPaise } = bookingInterval(
        {
          slotMinutes: resource.slotMinutes,
          opensAt: resource.opensAtMinutes,
          closesAt: resource.closesAtMinutes,
          price: resource.basePricePaise,
          peakPrice: resource.peakPricePaise,
          peakStart: resource.peakStartsAtMinutes,
          peakEnd: resource.peakEndsAtMinutes,
        },
        input.startsAt,
        input.endsAt,
        now,
      );

      const booking = await repo.hold(
        {
          ...input,
          userId,
          idempotencyKey: key,
          code: createId(),
          amountPaise,
          holdExpiresAt: new Date(now.getTime() + env.HOLD_MINUTES * MINUTE_MS),
        },
        slots,
      );
      return { booking, created: true };
    });
  } catch (error) {
    const cause = bookingConflict(error);
    if (!cause) throw error;
    const winner = await read.replay(userId, key);
    if (winner) return replay(winner, input);
    if (cause !== "slot") throw error;
    throw new AppError(
      "SLOT_TAKEN",
      409,
      "Requested slots are no longer available",
      {
        alternatives: await nearbyAlternatives(
          input.resourceId,
          input.startsAt,
          input.endsAt,
        ),
      },
    );
  }
}
