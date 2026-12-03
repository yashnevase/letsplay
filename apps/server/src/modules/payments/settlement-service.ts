/** Serialize alternate delivery paths so only a verified capture can close a payable. */
import { BOOKING_STATUS } from "../../constants/booking";
import { PAYMENT, REFUND, REFUND_REASON } from "../../constants/payment";
import { AppError } from "../../lib/app-error";
import { unitOfWork } from "../../lib/prisma";
import type { PaymentProvider } from "../../lib/payments/provider";
import { findOrder, paymentRef, type Order } from "./order-service";
import type { PayableLock } from "./payable/repository";
import { isPaymentUniqueConflict, paymentRepository } from "./repository";
import { paymentResult } from "./result-service";
import { processRefund } from "./refund-service";
import { webhookInput, type VerifyInput, type WebhookInput } from "./schema";

const read = paymentRepository();
const transact = unitOfWork(paymentRepository);
type Repository = ReturnType<typeof paymentRepository>;
type Capture = Pick<WebhookInput, "paymentId" | "status">;

function invalidProof() {
  return new AppError("PAYMENT_FAILED", 400, "Invalid payment proof");
}

function matchEvent(
  existing: Awaited<ReturnType<Repository["event"]>>,
  provider: string,
  expected: WebhookInput,
) {
  if (!existing) return false;
  const parsed = webhookInput.safeParse(existing.payload);
  if (
    existing.provider !== provider ||
    !parsed.success ||
    JSON.stringify(parsed.data) !== JSON.stringify(expected)
  )
    throw new AppError("CONFLICT", 409, "Event identifier already used");
  return true;
}

async function authorizeBooking(repo: Repository, id: string, now: Date) {
  const booking = await repo.payable.booking(id);
  if (!booking) throw new AppError("NOT_FOUND", 404, "Booking not found");
  const claimed = await repo.payable.confirmBooking(id, now);
  if (claimed.count) {
    await repo.confirmEmail(booking.user.email, booking.code);
    return;
  }
  await repo.payable.expireBooking(id, now);
  if (booking.status === BOOKING_STATUS.cancelled)
    return REFUND_REASON.cancelled;
  if (booking.status === BOOKING_STATUS.confirmed)
    return REFUND_REASON.duplicate;
  return REFUND_REASON.expired;
}

async function authorizeRegistration(repo: Repository, id: string, now: Date) {
  const registration = await repo.payable.registration(id);
  if (!registration)
    throw new AppError("NOT_FOUND", 404, "Registration not found");
  const updated = await repo.payable.confirmRegistration(id, now);
  if (updated.count) return;
  await repo.payable.expireRegistration(id, registration.tournamentId, now);
  return registration.status === BOOKING_STATUS.confirmed
    ? REFUND_REASON.duplicate
    : REFUND_REASON.expired;
}

async function applyResult(
  repo: Repository,
  order: Order,
  capture: Capture,
  now: Date,
) {
  if (order.status !== PAYMENT.created) {
    if (order.providerPaymentId !== capture.paymentId) throw invalidProof();
    if (order.status === PAYMENT.failed && capture.status === PAYMENT.paid) {
      throw new AppError(
        "INVALID_STATE",
        409,
        "Create a new order after a declined payment",
      );
    }
    return;
  }
  const changed = await repo.setResult(
    order.id,
    capture.paymentId,
    capture.status,
  );
  if (!changed.count || capture.status === PAYMENT.failed) return;
  const ref = paymentRef(order);
  const reason =
    ref.purpose === "booking"
      ? await authorizeBooking(repo, ref.refId, now)
      : await authorizeRegistration(repo, ref.refId, now);
  if (reason) await repo.queueRefund(order.id, order.amountPaise, reason);
}

async function settlementLock(order: Order): Promise<PayableLock> {
  const { purpose, refId } = paymentRef(order);
  if (purpose === "booking") {
    const booking = await read.payable.booking(refId);
    if (!booking) throw new AppError("NOT_FOUND", 404, "Booking not found");
    return { purpose, refId, resourceId: booking.resourceId };
  }
  // Resolve the immutable parent before the transaction so SQLite can start with a write.
  const registration = await read.payable.registration(refId);
  if (!registration)
    throw new AppError("NOT_FOUND", 404, "Registration not found");
  return { purpose, refId, tournamentId: registration.tournamentId };
}

async function settle(
  provider: PaymentProvider,
  original: Order,
  capture: Capture,
  event?: WebhookInput,
) {
  if (
    event &&
    (event.amountPaise !== original.amountPaise ||
      event.currency !== original.currency)
  )
    throw invalidProof();
  const lock = await settlementLock(original);
  try {
    await transact(async (repo) => {
      await repo.payable.lock(lock);
      const order = await repo.order(original.providerOrderId);
      if (!order) throw invalidProof();
      if (
        event &&
        matchEvent(await repo.event(event.eventId), provider.name, event)
      )
        return;
      const now = new Date();
      await applyResult(repo, order, capture, now);
      if (event) await repo.markEvent(provider.name, event, now);
    });
  } catch (error) {
    if (
      !event ||
      !isPaymentUniqueConflict(error) ||
      !matchEvent(await read.event(event.eventId), provider.name, event)
    )
      throw error;
  }

  const current = await findOrder(provider, original.providerOrderId);
  const refund = current.refunds[0];
  if (refund?.status === REFUND.pending)
    await processRefund(provider, refund.id);
  return paymentResult(provider, original.providerOrderId);
}

export async function verifyCheckout(
  provider: PaymentProvider,
  userId: string,
  input: VerifyInput,
) {
  const order = await findOrder(provider, input.orderId, userId);
  if (!provider.verifySignature({ ...input, orderId: order.providerOrderId }))
    throw invalidProof();
  return settle(provider, order, {
    paymentId: input.paymentId,
    status: PAYMENT.paid,
  });
}

export async function acceptWebhook(
  provider: PaymentProvider,
  rawBody: unknown,
  signature: string | undefined,
) {
  if (
    !Buffer.isBuffer(rawBody) ||
    !signature ||
    !provider.verifyWebhook(rawBody, signature)
  )
    throw invalidProof();
  let payload: unknown;
  try {
    payload = JSON.parse(rawBody.toString("utf8"));
  } catch {
    throw new AppError("VALIDATION", 400, "Invalid webhook body");
  }
  const parsed = webhookInput.safeParse(payload);
  if (!parsed.success)
    throw new AppError("VALIDATION", 400, "Invalid webhook event");
  const event = parsed.data;
  return settle(
    provider,
    await findOrder(provider, event.orderId),
    event,
    event,
  );
}
