/** Acquire occupancy by inserting database locks and recover scoped idempotent replays. */
import { env } from "../../config/env";
import {
  BOOKING_STATUS,
  HOST_BLOCK,
  PLAYER_BOOKING,
} from "../../constants/booking";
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

function replay(booking: Reservation, input: HoldInput, kind: string) {
  if (
    booking.kind !== kind ||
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
  kind: typeof PLAYER_BOOKING | typeof HOST_BLOCK = PLAYER_BOOKING,
) {
  const block = kind === HOST_BLOCK;
  if (block && !(await read.resource(input.resourceId, userId)))
    throw new AppError("NOT_FOUND", 404, "Resource not found");
  const previous = await read.replay(userId, key);
  if (previous) return replay(previous, input, kind);
  try {
    return await bookingTransaction(async (repo) => {
      await repo.lockVenue(input.resourceId);
      await repo.expire(clock(), { resourceId: input.resourceId });
      const resource = await repo.resource(
        input.resourceId,
        block ? userId : undefined,
      );
      if (!resource) throw new AppError("NOT_FOUND", 404, "Resource not found");
      const existing = await repo.replay(userId, key);
      if (existing) return replay(existing, input, kind);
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

      const booking = await repo.reserve(
        {
          ...input,
          userId,
          idempotencyKey: key,
          code: createId(),
          kind,
          status: block ? BOOKING_STATUS.confirmed : BOOKING_STATUS.held,
          amountPaise: block ? 0 : amountPaise,
          holdExpiresAt: block
            ? null
            : new Date(now.getTime() + env.HOLD_MINUTES * MINUTE_MS),
        },
        slots,
      );
      if (block) await repo.auditBlock(userId, booking.id);
      return { booking, created: true };
    });
  } catch (error) {
    const cause = bookingConflict(error);
    if (!cause) throw error;
    const winner = await read.replay(userId, key);
    if (winner) return replay(winner, input, kind);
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
