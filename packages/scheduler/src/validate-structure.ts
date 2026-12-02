/** Validate fixture coverage and bracket topology from the supplied matches alone. */
import { knockoutErrors } from "./validate-bracket";
import { hard } from "./violation";
import { samePlacement } from "./problem";
import { sourceIds } from "./participants";
import type { Match, Problem, Schedule, Violation } from "./types";

const sameTeam = (match: Match) =>
  Boolean(match.homeTeamId) && match.homeTeamId === match.awayTeamId;

function matchIdentityErrors(problem: Problem, schedule: Schedule) {
  const errors: Violation[] = [];
  const seen = new Set<string>();
  const n = problem.teams.length;
  const maxRound =
    problem.format === "round_robin"
      ? n - (n % 2 === 0 ? 1 : 0)
      : Math.ceil(Math.log2(n));
  for (const match of schedule) {
    if (!match.id || seen.has(match.id))
      errors.push(
        hard(
          "MATCH_ID",
          `Match identifier ${match.id} is empty or repeated.`,
          match.id,
        ),
      );
    seen.add(match.id);
    if (
      !Number.isInteger(match.round) ||
      match.round < 1 ||
      match.round > maxRound
    )
      errors.push(
        hard(
          "ROUND",
          `Match ${match.id} does not have a valid round.`,
          match.id,
        ),
      );
    if (sameTeam(match))
      errors.push(
        hard(
          "MATCH_PARTICIPANTS",
          `Match ${match.id} lists one team on both sides.`,
          match.id,
        ),
      );
  }
  return errors;
}

function knownPair(
  teamIds: Set<string>,
  home: string | null,
  away: string | null,
): home is string {
  return (
    home !== null && away !== null && teamIds.has(home) && teamIds.has(away)
  );
}

function roundRobinErrors(teamIds: Set<string>, schedule: Schedule) {
  const errors: Violation[] = [];
  const pairIds = new Map<string, string>();
  const roundTeamIds = new Map<string, string>();
  for (const match of schedule) {
    const { homeTeamId: home, awayTeamId: away, round, id } = match;
    if (
      away === null ||
      !knownPair(teamIds, home, away) ||
      sourceIds(match).length
    ) {
      errors.push(
        hard(
          "ROUND_ROBIN_TEAMS",
          `Match ${id} needs two known teams and no bracket source.`,
          id,
        ),
      );
      continue;
    }
    const key = JSON.stringify([home, away].sort());
    const samePair = pairIds.get(key);
    if (samePair !== undefined)
      errors.push(
        hard(
          "REPEATED_PAIR",
          `Teams ${home} and ${away} play more than once.`,
          samePair,
          id,
        ),
      );
    pairIds.set(key, id);
    for (const team of new Set([home, away])) {
      const roundKey = JSON.stringify([round, team]);
      const previous = roundTeamIds.get(roundKey);
      if (previous !== undefined)
        errors.push(
          hard(
            "ROUND_OVERBOOKED",
            `Team ${team} plays twice in round ${round}.`,
            previous,
            id,
          ),
        );
      roundTeamIds.set(roundKey, id);
    }
    if (!validWinner(match))
      errors.push(hard("WINNER", `Match ${id} has an invalid winner.`, id));
  }
  return errors;
}

function validWinner(match: Match) {
  return (
    !match.winnerId ||
    (match.status === "completed" &&
      [match.homeTeamId, match.awayTeamId].includes(match.winnerId))
  );
}

function sameFixture(a: Match, b: Match) {
  return (
    JSON.stringify([
      a.round,
      a.homeTeamId,
      a.awayTeamId,
      a.homeSourceMatchId,
      a.awaySourceMatchId,
      a.winnerId,
      a.status ?? "scheduled",
      Boolean(a.isPinned),
    ]) ===
    JSON.stringify([
      b.round,
      b.homeTeamId,
      b.awayTeamId,
      b.homeSourceMatchId,
      b.awaySourceMatchId,
      b.winnerId,
      b.status ?? "scheduled",
      Boolean(b.isPinned),
    ])
  );
}

function lockErrors(locked: Schedule, schedule: Schedule) {
  const byId = new Map(schedule.map((match) => [match.id, match]));
  return locked.flatMap((match) => {
    const candidate = byId.get(match.id);
    return candidate &&
      sameFixture(candidate, match) &&
      samePlacement(candidate, match)
      ? []
      : [
          hard(
            "LOCKED_MATCH",
            `Locked match ${match.id} must retain its original fixture, court and time.`,
            match.id,
          ),
        ];
  });
}

export function structureErrors(problem: Problem, schedule: Schedule) {
  const n = problem.teams.length;
  const expected = problem.format === "round_robin" ? (n * (n - 1)) / 2 : n - 1;
  const errors = matchIdentityErrors(problem, schedule);
  if (expected !== schedule.length)
    errors.push(
      hard(
        "FIXTURE_COUNT",
        `Expected ${expected} matches, but the schedule has ${schedule.length}.`,
      ),
    );
  const teamIds = new Set(problem.teams.map(({ id }) => id));
  const topology =
    problem.format === "round_robin"
      ? roundRobinErrors(teamIds, schedule)
      : knockoutErrors(teamIds, schedule);
  return [
    ...errors,
    ...topology,
    ...lockErrors(problem.locked ?? [], schedule),
  ];
}
