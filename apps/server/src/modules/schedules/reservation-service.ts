/** Replace only changed match reservations using the same uniqueness lock as player bookings. */
import type { Match, Schedule } from "@letsplay/scheduler";
import { BOOKING_STATUS } from "../../constants/booking";
import { MINUTE_MS } from "../../constants/discovery";
import { MATCH_STATUS, TOURNAMENT_MATCH } from "../../constants/schedule";
import { AppError } from "../../lib/app-error";
import { createId } from "../../lib/ids";
import type { ScheduleRepository, TournamentFacts } from "./repository";

function location(match: Match) {
  return {
    resourceId: match.resourceId,
    startsAt: new Date(match.start),
    endsAt: new Date(match.end),
  };
}

function insertFixtures(
  repo: ScheduleRepository,
  tournamentId: string,
  matches: Schedule,
) {
  // Add bracket edges only after every possible source exists for the foreign keys.
  return repo.insertMatches(
    matches.map((match) => ({
      ...location(match),
      id: match.id,
      tournamentId,
      round: match.round,
      homeRegistrationId: match.homeTeamId,
      awayRegistrationId: match.awayTeamId,
      status: MATCH_STATUS.scheduled,
      isPinned: match.isPinned ?? false,
    })),
  );
}

export async function replaceReservations(
  repo: ScheduleRepository,
  tournament: TournamentFacts,
  changes: Schedule,
  units: ReadonlyMap<string, number>,
  now: Date,
) {
  if (!changes.length) return;
  const initial = !tournament.matches.length;
  if (initial) await insertFixtures(repo, tournament.id, changes);
  else {
    const current = new Map(
      tournament.matches.map((match) => [match.id, match.bookingId]),
    );
    const previous = changes.flatMap((match) => current.get(match.id) ?? []);
    if (
      previous.length !== changes.length ||
      (await repo.releaseReservations(previous, now)) !== previous.length
    )
      throw new AppError(
        "INVALID_STATE",
        409,
        "A published reservation is no longer active",
      );
  }
  await repo.expireHolds(
    [...new Set(changes.map((match) => match.resourceId))].sort(),
    now,
  );
  const reservations = changes.map((match) => ({ match, id: createId() }));
  await repo.reserveBookings(
    reservations.map(({ match, id }) => ({
      ...location(match),
      id,
      code: id,
      matchId: match.id,
      userId: tournament.ownerId,
      kind: TOURNAMENT_MATCH,
      status: BOOKING_STATUS.confirmed,
      amountPaise: 0,
    })),
  );
  await repo.reserveSlots(
    reservations.flatMap(({ match, id }) => {
      const minutes = units.get(match.resourceId);
      if (!minutes || minutes < 1)
        throw new AppError(
          "SCHEDULE_INVALID",
          409,
          "Court has no booking grid",
        );
      const step = minutes * MINUTE_MS;
      const slots = [];
      for (let start = match.start; start < match.end; start += step)
        slots.push({
          bookingId: id,
          resourceId: match.resourceId,
          slotStart: new Date(start),
        });
      return slots;
    }),
  );
  for (const { match, id } of reservations)
    await repo.updateMatch(match.id, {
      ...location(match),
      bookingId: id,
      homeSourceMatchId: match.homeSourceMatchId,
      awaySourceMatchId: match.awaySourceMatchId,
    });
}
