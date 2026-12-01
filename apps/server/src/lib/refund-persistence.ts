/** Record refund intent inside the same transaction that closes a paid booking. */
import { PAYMENT, REFUND, REFUND_REASON } from "../constants/payment";
import type { DatabaseTransaction } from "./prisma";

export async function queueRefund(
  db: DatabaseTransaction,
  paymentId: string,
  amountPaise: number,
  reason: string,
) {
  return db.refund.upsert({
    where: { paymentId },
    update: {},
    create: { paymentId, amountPaise, reason, status: REFUND.pending },
  });
}

export async function queueCancellationRefunds(
  db: DatabaseTransaction,
  bookingId: string,
) {
  const paid = await db.payment.findMany({
    where: { bookingId, status: PAYMENT.paid },
    select: { id: true, amountPaise: true },
  });
  return Promise.all(
    paid.map((payment) =>
      queueRefund(db, payment.id, payment.amountPaise, REFUND_REASON.cancelled),
    ),
  );
}
