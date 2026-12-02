/** Apply organizer quota and registration capacity under the same locks as publication. */
import { env } from "../../config/env";
import { HOLD_SWEEP_BATCH } from "../../constants/booking";
import { MINUTE_MS } from "../../constants/discovery";
import { REGISTRATION_OPEN } from "../../constants/schedule";
import { AppError } from "../../lib/app-error";
import { createId } from "../../lib/ids";
import { toSlug } from "../../lib/slug";
import { ownerScope, type ScheduleActor } from "../schedules/draft-service";
import { tournamentRepository, type TournamentRepository } from "./repository";
import type { CreateInput, RegistrationInput } from "./schema";
import { tournamentTransaction } from "./transaction-service";

export const missingTournament = () =>
  new AppError("NOT_FOUND", 404, "Tournament not found");
export async function lockTournament(
  repo: TournamentRepository,
  id: string,
  ownerId?: string,
) {
  if (!(await repo.lock(id, ownerId)).count) throw missingTournament();
  return repo.byId(id);
}

/** Reserve organizer quota and create an audited draft. */
export function createTournament(actor: ScheduleActor, input: CreateInput) {
  return tournamentTransaction(async (repo) => {
    // Quota edits take the organizer row before inspecting usage.
    await repo.lockOrganizer(actor.id);
    await repo.lockQuota(actor.id);
    const quota = await repo.quota(actor.id);
    if (!quota && actor.role === "organizer")
      throw new AppError(
        "LIMIT_REACHED",
        409,
        "Organizer limits are unavailable",
      );
    if (
      quota &&
      (input.maxTeamsCount > quota.maxTeamsPerTournamentCount ||
        (await repo.activeCount(actor.id)) >= quota.maxActiveTournamentsCount)
    )
      throw new AppError("LIMIT_REACHED", 409, "Tournament quota exceeded");
    if (!(await repo.sport(input.sportId)))
      throw new AppError("NOT_FOUND", 404, "Sport not found");
    if (input.venueId && !(await repo.venue(input.venueId, actor.id)))
      throw new AppError("NOT_FOUND", 404, "Venue not found");
    const id = createId();
    const slug = (toSlug(input.name) || "tournament") + "-" + id.toLowerCase();
    const row = await repo.create({ ...input, id, slug, ownerId: actor.id });
    await repo.audit(actor.id, row.id, "tournament:create");
    return row;
  });
}

/** Open an owned draft for entrants. */
export function openRegistration(actor: ScheduleActor, id: string) {
  return tournamentTransaction(async (repo) => {
    const row = await lockTournament(repo, id, ownerScope(actor));
    if (row.status === REGISTRATION_OPEN) return row;
    if (row.status !== "draft")
      throw new AppError(
        "INVALID_STATE",
        409,
        "Tournament is no longer a draft",
      );
    await repo.audit(actor.id, id, "tournament:open-registration");
    return repo.setStatus(id, REGISTRATION_OPEN);
  });
}

async function claimEntry(
  repo: TournamentRepository,
  id: string,
  userId: string,
  input: RegistrationInput,
  fee: number,
  now: Date,
) {
  const existing = await repo.entry(id, input.teamName);
  if (existing && existing.status !== "expired")
    throw new AppError("CONFLICT", 409, "Team name is already registered");
  if (existing && existing.userId !== userId)
    throw new AppError("CONFLICT", 409, "Team name is already registered");
  if (!(await repo.reserve(id)).count)
    throw new AppError("CAPACITY_FULL", 409, "Tournament is full");
  const data = {
    status: fee > 0 ? "pending_payment" : "confirmed",
    expiresAt:
      fee > 0 ? new Date(now.getTime() + env.HOLD_MINUTES * MINUTE_MS) : null,
    unavailable: input.unavailable,
  };
  // Give retries a fresh payable so an old signed capture cannot claim the new place.
  if (existing)
    await repo.renewEntry(existing.id, { teamName: "~expired-" + existing.id });
  return repo.createEntry({
    ...data,
    tournamentId: id,
    userId,
    teamName: input.teamName,
  });
}

/** Reserve one team place. The payment order is created via the existing registration flow. */
export function registerTeam(
  id: string,
  userId: string,
  input: RegistrationInput,
) {
  return tournamentTransaction(async (repo) => {
    const row = await lockTournament(repo, id);
    if (row.isPrivate && row.ownerId !== userId) throw missingTournament();
    if (row.status !== REGISTRATION_OPEN)
      throw new AppError("INVALID_STATE", 409, "Registration is closed");
    const now = new Date();
    await repo.expire(id, now);
    return claimEntry(repo, id, userId, input, row.entryFeePaise, now);
  });
}

/** Release timed-out places once, with the same lock order as settlement. */
export async function sweepRegistrations() {
  const due = await tournamentRepository().due(new Date(), HOLD_SWEEP_BATCH);
  let released = 0;
  for (const id of new Set(due.map((row) => row.tournamentId)))
    released += await tournamentTransaction(async (repo) => {
      if (!(await repo.lock(id)).count) return 0;
      return repo.expire(id, new Date());
    });
  return released;
}
