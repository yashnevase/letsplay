/** Validate the complete draft and commit its changed reservations as one publication. */
import { setTimeout as wait } from "node:timers/promises";
import { HOLD_RETRY_DELAYS_MS } from "../../constants/booking";
import { REGISTRATION_OPEN } from "../../constants/schedule";
import { AppError } from "../../lib/app-error";
import { unitOfWork } from "../../lib/prisma";
import { scheduleContext, storedMatch } from "./context-service";
import {
  assertValid,
  loadTournament,
  ownerScope,
  scheduleRevision,
  withDisruption,
  type ScheduleActor,
} from "./draft-service";
import {
  allocateMatchIds,
  changedPlacement,
  placementErrors,
  trustedDraft,
} from "./placement-service";
import {
  isSlotConflict,
  retryableScheduleError,
  scheduleRepository,
} from "./repository";
import { replaceReservations } from "./reservation-service";
import type { PublishInput } from "./schema";

const transaction = unitOfWork(scheduleRepository);

async function commitDraft(
  id: string,
  actor: ScheduleActor,
  input: PublishInput,
) {
  return transaction(async (repo) => {
    const ownerId = ownerScope(actor);
    const lock = await repo.lock(id, ownerId);
    if (!lock.count)
      throw new AppError("NOT_FOUND", 404, "Tournament not found");
    const current = await loadTournament(repo, id, ownerId);
    if (scheduleRevision(current) !== input.revision)
      throw new AppError(
        "CONFLICT",
        409,
        "Published schedule changed. Create a new draft.",
      );
    await repo.lockPublicationVenues(
      [...new Set(input.schedule.map((match) => match.resourceId))],
      current.ownerId,
      current.venueId,
    );
    const now = new Date();
    // A late registration payment must not add an entrant after the schedule is published.
    if (await repo.pendingRegistration(id, now))
      throw new AppError(
        "INVALID_STATE",
        409,
        "Resolve pending registrations before publishing",
      );
    const { problem, published, units, gridStarts } = await scheduleContext(
      repo,
      current,
      now,
      false,
    );
    const previous = new Map(published.map((match) => [match.id, match]));
    const draft = trustedDraft(input.schedule, previous);
    const changes = draft.filter((match) =>
      changedPlacement(match, previous.get(match.id)),
    );
    // Occupancy is decided by inserting unique slot rows inside this transaction.
    const disrupted = withDisruption(problem, input.disruption);
    const warnings = assertValid(
      disrupted,
      draft,
      placementErrors(changes, gridStarts, now),
    );
    if (!changes.length)
      return {
        revision: input.revision,
        schedule: draft,
        warnings,
      };
    const next = previous.size ? changes : allocateMatchIds(draft);
    await replaceReservations(repo, current, next, units, now);
    if (current.status === "draft" || current.status === REGISTRATION_OPEN)
      await repo.setScheduled(id);
    await repo.audit(actor.id, id, changes.length, draft.length);
    const updated = await loadTournament(repo, id, ownerId);
    const schedule = updated.matches.map(storedMatch);
    return {
      revision: scheduleRevision(updated),
      schedule,
      warnings: assertValid(disrupted, schedule),
    };
  });
}

async function retryPublication(
  id: string,
  actor: ScheduleActor,
  input: PublishInput,
) {
  for (const delay of HOLD_RETRY_DELAYS_MS) {
    try {
      return await commitDraft(id, actor, input);
    } catch (error) {
      if (!retryableScheduleError(error)) throw error;
      await wait(delay);
    }
  }
  return commitDraft(id, actor, input);
}

/** Report an occupied booking unit only after every write has rolled back. */
export async function publishDraft(
  id: string,
  actor: ScheduleActor,
  input: PublishInput,
) {
  try {
    return await retryPublication(id, actor, input);
  } catch (error) {
    if (!isSlotConflict(error)) throw error;
    throw new AppError(
      "SLOT_TAKEN",
      409,
      "A court slot is already reserved. Repair the published schedule and retry.",
    );
  }
}
