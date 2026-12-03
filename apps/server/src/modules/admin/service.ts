/** Serialize staff mutations and revoke sessions when account access changes. */
import type { Role } from "@letsplay/shared";
import { AppError } from "../../lib/app-error";
import { unitOfWork } from "../../lib/prisma";
import { invalidateHome } from "../home/service";
import { adminRepository } from "./repository";
import type { UserUpdate } from "./schema";
const read = adminRepository();
const transact = unitOfWork(adminRepository);
type Actor = { id: string; role: Role };
const missing = () => new AppError("NOT_FOUND", 404, "Not found");
export const overview = () => read.overview();
export async function organizerLimits(id: string) {
  const row = await read.limits(id);
  if (!row) throw missing();
  return row;
}
export function records(
  kind: "users" | "auditLog" | "applications" | "venues",
  limit: number,
  cursor?: string,
) {
  return read[kind](limit, cursor);
}
export async function venueStatus(id: string) {
  const row = await read.venue(id);
  if (!row) throw missing();
  return row;
}
export async function moderateVenue(
  actorId: string,
  id: string,
  status: "approved" | "suspended",
) {
  const result = await transact(async (repo) => {
    if (!(await repo.lockVenue(id)).count) throw missing();
    const row = await repo.updateVenue(id, status);
    await repo.audit(actorId, "venue:status", "venue", id, { status });
    return row;
  });
  invalidateHome();
  return result;
}
function assertUserChange(
  actor: Actor,
  id: string,
  targetRole: string,
  input: UserUpdate,
) {
  if (actor.id === id || targetRole === "super_admin")
    throw new AppError("FORBIDDEN", 403, "This account cannot be changed");
  if (
    actor.role !== "super_admin" &&
    (targetRole === "admin" || input.role !== undefined)
  )
    throw new AppError("FORBIDDEN", 403, "Super admin access required");
}
export async function moderateUser(
  actor: Actor,
  id: string,
  input: UserUpdate,
) {
  const result = await transact(async (repo) => {
    if (!(await repo.lockUser(id)).count) throw missing();
    const existing = await repo.user(id);
    assertUserChange(actor, id, existing.role, input);
    if (input.role === "organizer" && !existing.isEmailVerified)
      throw new AppError(
        "INVALID_STATE",
        409,
        "Organizer email must be verified",
      );
    const now = new Date();
    const disabledAt =
      input.isDisabled === undefined
        ? undefined
        : input.isDisabled
          ? now
          : null;
    const row = await repo.updateUser(id, { role: input.role, disabledAt });
    await repo.revoke(id, now);
    if (input.role === "organizer") await repo.ensureLimits(id);
    await repo.audit(actor.id, "user:access", "user", id, {
      role: row.role,
      isDisabled: row.disabledAt !== null,
    });
    return row;
  });
  invalidateHome();
  return result;
}
