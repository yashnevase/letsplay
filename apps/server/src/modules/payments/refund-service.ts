/** Process persisted refund intent after settlement using an idempotent gateway request. */
import { PAYMENT, REFUND, REFUND_BATCH } from "../../constants/payment";
import { logger } from "../../lib/logger";
import { configuredPaymentProvider } from "../../lib/payments/configured";
import type { PaymentProvider } from "../../lib/payments/provider";
import { unitOfWork } from "../../lib/prisma";
import { paymentRepository } from "./repository";

const read = paymentRepository();
const transact = unitOfWork(paymentRepository);

export async function processRefund(provider: PaymentProvider, id: string) {
  const refund = await read.refund(id);
  const payment = refund?.payment;
  if (
    !refund ||
    refund.status !== REFUND.pending ||
    !payment?.providerPaymentId ||
    payment.status !== PAYMENT.paid ||
    payment.provider !== provider.name
  )
    return;
  try {
    const result = await provider.refund({
      paymentId: payment.providerPaymentId,
      amountPaise: refund.amountPaise,
      idempotencyKey: refund.id,
    });
    await transact(async (repo) => {
      const changed = await repo.completeRefund(refund.id, result.refundId);
      if (changed.count) {
        await repo.markRefunded(payment.id);
        await repo.auditRefund(
          refund.id,
          payment.id,
          refund.amountPaise,
          refund.reason,
        );
      }
    });
  } catch {
    await read.deferRefund(id);
    logger.warn({ refundId: id }, "test refund remains pending");
  }
}

export async function processCancellationRefunds(ids: string[]) {
  if (!configuredPaymentProvider) return;
  for (const id of ids) await processRefund(configuredPaymentProvider, id);
}

export async function sweepRefunds() {
  const provider = configuredPaymentProvider;
  if (!provider) return;
  for (const row of await read.pendingRefunds(REFUND_BATCH))
    await processRefund(provider, row.id);
}
