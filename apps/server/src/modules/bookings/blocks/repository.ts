/** Scope changes to host blocks at venues owned by the caller. */
import { BOOKING_STATUS, HOST_BLOCK } from "../../../constants/booking";
import type { DatabaseTransaction } from "../../../lib/prisma";
import { bookingFields } from "../booking-fields";

export function blockRepository(db: DatabaseTransaction) {
  const ownedBlock = (id: string, ownerId: string) => ({
    id,
    kind: HOST_BLOCK,
    resource: { venue: { ownerId } },
  });
  const audit = (actorId: string, entityId: string, action: string) =>
    db.auditLog.create({
      data: { actorId, entityId, entityType: "booking", action, meta: {} },
    });
  return {
    cancelBlock: (id: string, ownerId: string, now: Date) =>
      db.booking.updateMany({
        where: {
          ...ownedBlock(id, ownerId),
          status: BOOKING_STATUS.confirmed,
          startsAt: { gt: now },
        },
        data: { status: BOOKING_STATUS.cancelled, cancelledAt: now },
      }),
    ownedBlock: (id: string, ownerId: string) =>
      db.booking.findFirst({
        where: ownedBlock(id, ownerId),
        select: bookingFields,
      }),
    auditRelease: (actorId: string, id: string) =>
      audit(actorId, id, "booking:host-release"),
    auditBlock: (actorId: string, id: string) =>
      audit(actorId, id, "booking:host-block"),
  };
}
