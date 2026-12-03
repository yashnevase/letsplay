/** Use a stable provider receipt per actor and key. Keep provider calls outside transactions. */
import { PAYMENT_CURRENCY } from "../../constants/payment";
import { BOOKING_STATUS } from "../../constants/booking";
import { REGISTRATION_OPEN } from "../../constants/schedule";
import { requireOwned } from "../../lib/ownership";
import { AppError } from "../../lib/app-error";
import { tokenHash } from "../../lib/credentials";
import { unitOfWork } from "../../lib/prisma";
import type { PaymentProvider } from "../../lib/payments/provider";
import { isPaymentUniqueConflict, paymentRepository } from "./repository";
import type { PayableLock } from "./payable/repository";
import type { OrderInput } from "./schema";

const read = paymentRepository();
const transact = unitOfWork(paymentRepository);
export type Order = NonNullable<Awaited<ReturnType<typeof read.order>>>;

export function requireProvider(
  provider: PaymentProvider | null,
): PaymentProvider {
  if (!provider)
    throw new AppError("UNAVAILABLE", 503, "Payment provider unavailable");
  return provider;
}

export function paymentRef(order: Order): OrderInput {
  if (order.bookingId && !order.registrationId)
    return { purpose: "booking", refId: order.bookingId };
  if (!order.bookingId && order.registrationId)
    return { purpose: "registration", refId: order.registrationId };
  throw new AppError("INVALID_STATE", 409, "Payment has no valid payable");
}

export async function findOrder(
  provider: PaymentProvider,
  orderId: string,
  userId?: string,
) {
  const order = await read.order(orderId);
  if (
    !order ||
    order.provider !== provider.name ||
    (userId && order.userId !== userId)
  )
    throw new AppError("NOT_FOUND", 404, "Payment order not found");
  return order;
}

function eligibleBooking(
  booking: NonNullable<Awaited<ReturnType<typeof read.payable.booking>>>,
  now: Date,
) {
  const { resource } = booking;
  return (
    resource.isActive &&
    resource.venue.status === "approved" &&
    resource.venue.deletedAt === null &&
    resource.venue.city.isActive &&
    booking.status === BOOKING_STATUS.held &&
    booking.holdExpiresAt !== null &&
    booking.holdExpiresAt > now &&
    booking.startsAt > now
  );
}

async function payableState(
  repo: typeof read,
  input: OrderInput,
  userId: string,
  now: Date,
): Promise<{ amountPaise: number; eligible: boolean; lock: PayableLock }> {
  const payable = repo.payable;
  if (input.purpose === "booking") {
    const booking = requireOwned(await payable.booking(input.refId), userId);
    return {
      amountPaise: booking.amountPaise,
      eligible: eligibleBooking(booking, now),
      lock: {
        purpose: "booking",
        refId: booking.id,
        resourceId: booking.resourceId,
      },
    };
  }
  const registration = requireOwned(
    await payable.registration(input.refId),
    userId,
  );
  return {
    amountPaise: registration.tournament.entryFeePaise,
    lock: {
      purpose: "registration",
      refId: registration.id,
      tournamentId: registration.tournamentId,
    },
    eligible:
      registration.tournament.status === REGISTRATION_OPEN &&
      registration.tournament.deletedAt === null &&
      registration.status === "pending_payment" &&
      registration.expiresAt !== null &&
      registration.expiresAt > now,
  };
}

function orderView(order: Order, input: OrderInput, userId: string) {
  const ref = paymentRef(order);
  if (
    order.userId !== userId ||
    ref.purpose !== input.purpose ||
    ref.refId !== input.refId
  )
    throw new AppError(
      "CONFLICT",
      409,
      "Idempotency key already used for another payable",
    );
  return {
    orderId: order.providerOrderId,
    amountPaise: order.amountPaise,
    provider: order.provider,
    status: order.status,
  };
}

export async function createPaymentOrder(
  provider: PaymentProvider,
  userId: string,
  input: OrderInput,
  key: string,
) {
  // Receipt generation is deterministic and includes only the actor and idempotency key.
  const receipt = tokenHash(JSON.stringify([userId, key]));
  const { amountPaise, eligible, lock } = await payableState(
    read,
    input,
    userId,
    new Date(),
  );
  if (amountPaise < 0)
    throw new AppError("INVALID_STATE", 409, "Invalid stored payment amount");
  // An idempotent gateway receipt also resolves replays for a closed payable.
  const { orderId } = await provider.createOrder({ amountPaise, receipt });
  if (!eligible) {
    const previous = await read.order(orderId);
    if (previous) return orderView(previous, input, userId);
    throw new AppError(
      "HOLD_EXPIRED",
      409,
      "Booking or registration is no longer payable",
    );
  }
  try {
    return await transact(async (repo) => {
      await repo.payable.lock(lock);
      const previous = await repo.order(orderId);
      if (previous) return orderView(previous, input, userId);
      const current = await payableState(repo, input, userId, new Date());
      if (!current.eligible)
        throw new AppError(
          "HOLD_EXPIRED",
          409,
          "Booking or registration is no longer payable",
        );
      if (current.amountPaise !== amountPaise)
        throw new AppError("CONFLICT", 409, "Checkout price changed");
      const order = await repo.createOrder({
        userId,
        provider: provider.name,
        providerOrderId: orderId,
        amountPaise,
        currency: PAYMENT_CURRENCY,
        ...(input.purpose === "booking"
          ? { bookingId: input.refId }
          : { registrationId: input.refId }),
      });
      return orderView(order, input, userId);
    });
  } catch (error) {
    if (!isPaymentUniqueConflict(error)) throw error;
    return orderView(await findOrder(provider, orderId), input, userId);
  }
}
