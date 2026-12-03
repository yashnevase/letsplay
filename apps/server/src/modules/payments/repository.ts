/** Persist only selected checkout fields, verified events, and durable refund work. */
import { Prisma } from "@prisma/client";
import { PAYMENT, REFUND } from "../../constants/payment";
import { prisma } from "../../lib/prisma";
import { queueRefund } from "../../lib/refund-persistence";
import { payableRepository } from "./payable/repository";
import type { WebhookInput } from "./schema";

const payment = {
  id: true,
  bookingId: true,
  registrationId: true,
  userId: true,
  provider: true,
  providerOrderId: true,
  providerPaymentId: true,
  amountPaise: true,
  currency: true,
  status: true,
  refunds: { select: { id: true, status: true, reason: true }, take: 1 },
} as const;

export function paymentRepository(db: Prisma.TransactionClient = prisma) {
  return {
    payable: payableRepository(db),
    order: (providerOrderId: string) =>
      db.payment.findUnique({ where: { providerOrderId }, select: payment }),
    createOrder: (data: {
      userId: string;
      provider: string;
      providerOrderId: string;
      amountPaise: number;
      currency: string;
      bookingId?: string;
      registrationId?: string;
    }) =>
      db.payment.create({
        data: { ...data, status: PAYMENT.created },
        select: payment,
      }),
    event: (eventId: string) =>
      db.paymentEvent.findUnique({
        where: { eventId },
        select: { provider: true, payload: true },
      }),
    markEvent: (provider: string, event: WebhookInput, processedAt: Date) =>
      db.paymentEvent.create({
        data: {
          provider,
          eventId: event.eventId,
          type: event.status,
          payload: event,
          processedAt,
        },
      }),
    setResult: (
      id: string,
      providerPaymentId: string,
      status: typeof PAYMENT.paid | typeof PAYMENT.failed,
    ) =>
      db.payment.updateMany({
        where: { id, status: PAYMENT.created },
        data: {
          providerPaymentId,
          status,
          failureReason: status === PAYMENT.failed ? "PROVIDER_DECLINED" : null,
        },
      }),
    refund: (id: string) =>
      db.refund.findUnique({
        where: { id },
        select: {
          id: true,
          status: true,
          amountPaise: true,
          reason: true,
          payment: {
            select: {
              id: true,
              status: true,
              provider: true,
              providerPaymentId: true,
            },
          },
        },
      }),
    pendingRefunds: (limit: number) =>
      db.refund.findMany({
        where: { status: REFUND.pending },
        orderBy: [{ updatedAt: "asc" }, { id: "asc" }],
        take: limit,
        select: { id: true },
      }),
    deferRefund: (id: string) =>
      db.refund.updateMany({
        where: { id, status: REFUND.pending },
        data: { updatedAt: new Date() },
      }),
    queueRefund: (paymentId: string, amountPaise: number, reason: string) =>
      queueRefund(db, paymentId, amountPaise, reason),
    completeRefund: (id: string, providerRefundId: string) =>
      db.refund.updateMany({
        where: { id, status: REFUND.pending },
        data: { status: REFUND.succeeded, providerRefundId },
      }),
    markRefunded: (id: string) =>
      db.payment.updateMany({
        where: { id, status: PAYMENT.paid },
        data: { status: PAYMENT.refunded },
      }),
    auditRefund: (
      id: string,
      paymentId: string,
      amountPaise: number,
      reason: string,
    ) =>
      db.auditLog.create({
        data: {
          entityId: id,
          entityType: "refund",
          action: "payment:refund",
          meta: { paymentId, amountPaise, reason },
        },
      }),
    confirmEmail: (to: string, code: string) =>
      db.emailOutbox.create({
        data: { to, template: "booking_confirmation", payload: { code } },
      }),
  };
}

/** Uniqueness is used for deterministic orders and verified event replay. */
export const isPaymentUniqueConflict = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === "P2002";
