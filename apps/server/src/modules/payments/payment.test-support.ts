/** Exercise real booking and payment endpoints with disposable buyers and records. */
import { createHmac, randomUUID } from "node:crypto";
import { env } from "../../config/env";
import { hashPassword } from "../../lib/credentials";
import { MockProvider } from "../../lib/payments/mock";
import { prisma } from "../../lib/prisma";
import { api, login, mutate, password } from "../auth/auth.test-support";
import { bookingService } from "../bookings/service";
import {
  catalogFixture,
  removeFixture,
} from "../discovery/catalog.test-support";

export async function paymentFixture() {
  const f = await catalogFixture();
  const provider = new MockProvider(env.PAYMENT_WEBHOOK_SECRET);
  const events = new Set<string>();
  const owner = await prisma.user.update({
    where: { id: f.owner.id },
    data: { isEmailVerified: true, passwordHash: await hashPassword(password) },
  });
  const client = api();
  const { cookies } = await login(client, owner.email);

  async function hold(unit = 0) {
    const startsAt = new Date(
      Date.parse("2099-02-01T00:30:00.000Z") + unit * 1_800_000,
    );
    return (
      await bookingService.hold(
        owner.id,
        {
          resourceId: f.resource.id,
          startsAt,
          endsAt: new Date(startsAt.getTime() + 1_800_000),
        },
        randomUUID(),
      )
    ).booking;
  }

  function request(path: string, body: object, key?: string) {
    const test = mutate(client, "/payments/" + path, cookies, body);
    return key ? test.set("Idempotency-Key", key) : test;
  }

  async function order(
    refId: string,
    key = randomUUID(),
    purpose: "booking" | "registration" = "booking",
  ) {
    const response = await request("order", { purpose, refId }, key).expect(
      200,
    );
    return response.body.data as {
      orderId: string;
      amountPaise: number;
      provider: string;
      status: string;
    };
  }

  function proof(
    order: Parameters<MockProvider["simulate"]>[0],
    outcome: "paid" | "failed" = "paid",
  ) {
    const value = provider.simulate(order, outcome);
    const event = JSON.parse(value.rawBody.toString("utf8")) as Record<
      string,
      string | number
    >;
    if (typeof event.eventId === "string") events.add(event.eventId);
    return { ...value, event };
  }

  function webhook(rawBody: Buffer, signature: string) {
    return client
      .post("/api/v1/payments/webhook")
      .set("Content-Type", "application/json")
      .set("X-Payment-Signature", signature)
      .send(rawBody.toString("utf8"));
  }

  function signedEvent(event: Record<string, string | number>) {
    if (typeof event.eventId === "string") events.add(event.eventId);
    const raw = Buffer.from(JSON.stringify(event));
    return webhook(
      raw,
      createHmac("sha256", env.PAYMENT_WEBHOOK_SECRET)
        .update(raw)
        .digest("hex"),
    );
  }

  async function cleanup() {
    const refunds = await prisma.refund.findMany({
      where: { payment: { userId: owner.id } },
      select: { id: true },
    });
    await prisma.$transaction([
      prisma.auditLog.deleteMany({
        where: {
          entityType: "refund",
          entityId: { in: refunds.map(({ id }) => id) },
        },
      }),
      prisma.paymentEvent.deleteMany({
        where: { eventId: { in: [...events] } },
      }),
      prisma.refund.deleteMany({ where: { payment: { userId: owner.id } } }),
      prisma.payment.deleteMany({ where: { userId: owner.id } }),
      prisma.registration.deleteMany({ where: { userId: owner.id } }),
      prisma.tournament.deleteMany({ where: { ownerId: owner.id } }),
      prisma.emailOutbox.deleteMany({ where: { to: owner.email } }),
      prisma.refreshToken.deleteMany({ where: { userId: owner.id } }),
    ]);
    await removeFixture(f);
  }

  return {
    catalog: f,
    owner,
    client,
    cookies,
    hold,
    request,
    order,
    proof,
    webhook,
    signedEvent,
    cleanup,
  };
}

export async function withPayment(
  work: (fixture: Awaited<ReturnType<typeof paymentFixture>>) => Promise<void>,
) {
  const f = await paymentFixture();
  try {
    await work(f);
  } finally {
    await f.cleanup();
  }
}
