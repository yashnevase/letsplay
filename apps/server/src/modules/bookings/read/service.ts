/** Scope booking history, tickets, and review details to their buyer. */
import { AppError } from "../../../lib/app-error";
import { bookingReads } from "./repository";
import { permissionMap, type Permission, type Role } from "@letsplay/shared";
export async function managed(
  actor: { id: string; role: Role },
  limit: number,
  cursor?: string,
) {
  const owner = (permissionMap[actor.role] as readonly Permission[]).includes(
    "booking:view:any",
  )
    ? undefined
    : actor.id;
  const rows = await bookingReads.managed(owner, limit, cursor);
  return {
    data: rows.slice(0, limit),
    meta: {
      hasMore: rows.length > limit,
      nextCursor: rows.length > limit ? rows[limit - 1]?.id : undefined,
    },
  };
}
export async function history(userId: string, limit: number, cursor?: string) {
  const rows = await bookingReads.list(userId, limit, cursor);
  return {
    data: rows.slice(0, limit),
    meta: {
      hasMore: rows.length > limit,
      nextCursor: rows.length > limit ? rows[limit - 1]?.id : undefined,
    },
  };
}
export async function receipt(userId: string, key: string, hold = false) {
  const row = await (hold
    ? bookingReads.hold(userId, key)
    : bookingReads.ticket(userId, key));
  if (!row) throw new AppError("NOT_FOUND", 404, "Booking not found");
  return row;
}
