/** Reuse one refund-aware response for order replays and both settlement deliveries. */
import { BOOKING_STATUS } from "../../constants/booking";
import { PAYMENT, REFUND } from "../../constants/payment";
import type { PaymentProvider } from "../../lib/payments/provider";
import { findOrder } from "./order-service";
import { paymentRepository } from "./repository";

const read = paymentRepository();

export async function paymentResult(
  provider: PaymentProvider,
  orderId: string,
) {
  const order = await findOrder(provider, orderId);
  const refund = order.refunds[0];
  const result = {
    orderId: order.providerOrderId,
    status: order.status,
    refundReason: refund?.reason,
  };
  if (refund?.status === REFUND.pending)
    return { ...result, status: "refund_pending" };
  if (order.status !== PAYMENT.paid || !order.bookingId) return result;

  const booking = await read.payable.booking(order.bookingId);
  // Cancellation can commit between these reads. Only return a code for a confirmed booking.
  if (booking?.status !== BOOKING_STATUS.confirmed)
    return { ...result, status: "refund_pending" };
  return { ...result, bookingCode: booking.code };
}
