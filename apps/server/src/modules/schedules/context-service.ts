/** Derive solver inputs from confirmed registrations, authorized courts, and persisted coordinates. */
import type { Match, Problem, Window } from "@letsplay/scheduler";
import { z } from "zod";
import {
  MAX_DRAFT_MATCHES,
  MAX_SCHEDULE_COURTS,
  MAX_SCHEDULE_DAYS,
  MAX_SCHEDULE_OCCUPANCY,
  MATCH_STATUS,
} from "../../constants/schedule";
import { MINUTE_MS } from "../../constants/discovery";
import { AppError } from "../../lib/app-error";
import { LOCAL_DAY_MS, localDateAt, localMidnight } from "../../lib/slot-grid";
import { courtCalendar } from "./court-calendar-service";
import type { ScheduleRepository, TournamentFacts } from "./repository";
import { intervalSchema } from "./schema";

const unavailable = z.array(
  z.union([
    intervalSchema,
    z
      .object({
        startsAt: z.iso.datetime({ offset: true }),
        endsAt: z.iso.datetime({ offset: true }),
      })
      .strict()
      .transform((window) => ({
        start: Date.parse(window.startsAt),
        end: Date.parse(window.endsAt),
      }))
      .pipe(intervalSchema),
  ]),
);

const isFrozen = (match: Match) =>
  match.isPinned || match.status === "completed" || match.status === "live";

type StoredMatch = TournamentFacts["matches"][number];

function completedWinner(row: StoredMatch) {
  return row.status !== MATCH_STATUS.completed ||
    row.homeScore === null ||
    row.awayScore === null ||
    row.homeScore === row.awayScore
    ? undefined
    : ((row.homeScore > row.awayScore
        ? row.homeRegistrationId
        : row.awayRegistrationId) ?? undefined);
}

/** Convert match dates to the solver's UTC millisecond representation. */
export function storedMatch(row: StoredMatch): Match {
  return {
    id: row.id,
    round: row.round,
    homeTeamId: row.homeRegistrationId,
    awayTeamId: row.awayRegistrationId,
    winnerId: completedWinner(row),
    homeSourceMatchId: row.homeSourceMatchId ?? undefined,
    awaySourceMatchId: row.awaySourceMatchId ?? undefined,
    resourceId: row.resourceId,
    start: row.startsAt.getTime(),
    end: row.endsAt.getTime(),
    status:
      row.status === MATCH_STATUS.completed || row.status === MATCH_STATUS.live
        ? row.status
        : MATCH_STATUS.scheduled,
    isPinned: row.isPinned,
  };
}

function dateRange(tournament: TournamentFacts): Window {
  const start = localMidnight(localDateAt(tournament.startsOn.getTime()));
  const end =
    localMidnight(localDateAt(tournament.endsOn.getTime())) + LOCAL_DAY_MS;
  if (end <= start || (end - start) / LOCAL_DAY_MS > MAX_SCHEDULE_DAYS)
    throw new AppError(
      "SCHEDULE_INFEASIBLE",
      409,
      "Tournament dates exceed the scheduling horizon",
      {
        infeasible: [
          {
            code: "DATE_RANGE",
            message: `Choose a tournament window of at most ${MAX_SCHEDULE_DAYS} days.`,
          },
        ],
      },
    );
  return { start, end };
}

function checkContextSize(count: number, maximum: number, message: string) {
  if (count > maximum)
    throw new AppError("SCHEDULE_INFEASIBLE", 409, message, {
      infeasible: [{ code: "SEARCH_LIMIT", message }],
    });
}

export async function scheduleContext(
  repo: ScheduleRepository,
  tournament: TournamentFacts,
  now: Date,
  includeOccupancy: boolean,
) {
  const range = dateRange(tournament);
  const published = tournament.matches.map(storedMatch);
  const locked = published.filter(isFrozen);
  const [teams, facts] = await Promise.all([
    repo.teams(tournament.id),
    repo.resources(tournament, [
      ...new Set(published.map((match) => match.resourceId)),
    ]),
  ]);
  const knockout = tournament.format === "knockout";
  const fixtureCount = knockout
    ? teams.length - 1
    : (teams.length * (teams.length - 1)) / 2;
  checkContextSize(
    fixtureCount,
    MAX_DRAFT_MATCHES,
    "The tournament has more fixtures than can be published in one schedule.",
  );
  checkContextSize(
    facts.length,
    MAX_SCHEDULE_COURTS,
    "Choose a venue with fewer eligible courts.",
  );
  const units = new Map(facts.map((item) => [item.id, item.slotMinutes]));
  const { resources, gridStarts } = courtCalendar(
    facts,
    tournament,
    range,
    locked,
  );
  const blackouts = new Map<string, Window[]>();
  if (includeOccupancy) {
    const bookingIds = tournament.matches.flatMap((match) =>
      match.bookingId ? [match.bookingId] : [],
    );
    const slots = await repo.occupied(
      facts.map((item) => item.id),
      bookingIds,
      new Date(range.start),
      new Date(range.end),
      now,
    );
    checkContextSize(
      slots.length,
      MAX_SCHEDULE_OCCUPANCY,
      "The tournament window contains too many occupancy rows. Choose a smaller window.",
    );
    for (const row of slots) {
      const start = row.slotStart.getTime();
      const end = start + (units.get(row.resourceId) ?? 0) * MINUTE_MS;
      const previous = blackouts.get(row.resourceId) ?? [];
      previous.push({ start, end });
      blackouts.set(row.resourceId, previous);
    }
  }
  const problem: Problem = {
    teams: teams.map((team) => {
      const windows = unavailable.safeParse(team.unavailable);
      if (!windows.success)
        throw new AppError(
          "SCHEDULE_INVALID",
          409,
          "A team has invalid unavailable hours",
        );
      return { id: team.id, unavailable: windows.data };
    }),
    resources: resources.map((resource) => ({
      ...resource,
      blackouts: blackouts.get(resource.id) ?? [],
    })),
    format: knockout ? "knockout" : "round_robin",
    matchMinutes: tournament.matchMinutes,
    restMinutes: tournament.restMinutes,
    locked,
  };
  return { problem, published, units, gridStarts };
}
