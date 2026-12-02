/** Check actual assignments without sharing candidate selection or search logic. */
import { MINUTE, frozen, overlaps } from "./problem";
import { mergeWindows } from "./availability";
import { sourceIds } from "./participants";
import { checkMatch } from "./validate-placement";
import { hard } from "./violation";
import type { Match, Problem, Schedule, Violation } from "./types";

export type Participants = Map<string, ReadonlySet<string>>;

function addMatch(index: Map<string, Match[]>, key: string, match: Match) {
  const group = index.get(key) ?? [];
  group.push(match);
  index.set(key, group);
}

export function appearances(schedule: Schedule, participants: Participants) {
  const teams = new Map<string, Match[]>();
  const resources = new Map<string, Match[]>();
  for (const match of [...schedule].sort((a, b) => a.start - b.start)) {
    for (const team of participants.get(match.id) ?? [])
      addMatch(teams, team, match);
    addMatch(resources, match.resourceId, match);
  }
  return { teams, resources };
}

function* scanGroup(
  matches: Match[],
  gap: number,
  immovable: (match: Match) => boolean,
  report: (a: Match, b: Match) => Violation,
) {
  const latest = new Map<boolean, Match>();
  for (const match of matches) {
    // The greatest end in each class is sufficient to cover affected matches
    // and distinguish conflicts between two frozen matches.
    for (const previous of latest.values())
      if (match.start < previous.end + gap) yield report(previous, match);
    const fixed = immovable(match);
    if ((latest.get(fixed)?.end ?? -Infinity) < match.end)
      latest.set(fixed, match);
  }
}

function* dependencyErrors(schedule: Schedule) {
  const byId = new Map(schedule.map((match) => [match.id, match]));
  for (const match of schedule) {
    for (const id of sourceIds(match)) {
      const feeder = byId.get(id);
      if (feeder && feeder.end > match.start)
        yield hard(
          "BRACKET_ORDER",
          `Match ${match.id} begins before feeder ${id} finishes.`,
          id,
          match.id,
        );
    }
  }
}

function* forbiddenPairErrors(
  teams: Map<string, Match[]>,
  pairs: readonly (readonly [string, string])[],
  immovable: (match: Match) => boolean,
) {
  for (const [left, right] of pairs) {
    const leftMatches = teams.get(left) ?? [];
    const rightMatches = teams.get(right) ?? [];
    const emit = (a: Match, b: Match) =>
      hard(
        "FORBIDDEN_OVERLAP",
        `Teams ${left} and ${right} cannot play in overlapping matches.`,
        a.id,
        b.id,
      );
    yield* crossGroup(leftMatches, rightMatches, immovable, emit);
    yield* crossGroup(rightMatches, leftMatches, immovable, emit);
  }
}

function* crossGroup(
  source: Match[],
  target: Match[],
  immovable: (match: Match) => boolean,
  report: (a: Match, b: Match) => Violation,
) {
  const fixed = target.filter(immovable);
  const open = target.filter((match) => !immovable(match));
  for (const match of source) {
    for (const group of [fixed, open]) {
      const other = group.find(
        (candidate) => candidate.id !== match.id && overlaps(candidate, match),
      );
      if (other) yield report(match, other);
    }
  }
}

export function* constraintErrors(
  problem: Problem,
  schedule: Schedule,
  participants: Participants,
) {
  const resources = new Map(
    problem.resources.map((resource) => [
      resource.id,
      { ...resource, blackouts: mergeWindows(resource.blackouts ?? []) },
    ]),
  );
  const unavailable = new Map(
    problem.teams.map((team) => [team.id, team.unavailable ?? []]),
  );
  for (const match of schedule)
    yield* checkMatch(
      problem,
      match,
      resources.get(match.resourceId),
      unavailable,
      participants.get(match.id) ?? new Set(),
    );
  const by = appearances(schedule, participants);
  const locks = new Set(problem.locked?.map(({ id }) => id));
  const immovable = (match: Match) => locks.has(match.id) || frozen(match);
  for (const [court, matches] of by.resources)
    yield* scanGroup(matches, 0, immovable, (a, b) =>
      hard(
        "RESOURCE_OVERLAP",
        `Court ${court} hosts overlapping matches ${a.id} and ${b.id}.`,
        a.id,
        b.id,
      ),
    );
  for (const [team, matches] of by.teams)
    yield* scanGroup(
      matches,
      problem.restMinutes * MINUTE,
      immovable,
      (a, b) =>
        b.start < a.end
          ? hard(
              "TEAM_OVERLAP",
              `Team ${team} can be in overlapping matches ${a.id} and ${b.id}.`,
              a.id,
              b.id,
            )
          : hard(
              "TEAM_REST",
              `Team ${team} needs ${problem.restMinutes} minutes between ${a.id} and ${b.id}.`,
              a.id,
              b.id,
            ),
    );
  yield* dependencyErrors(schedule);
  yield* forbiddenPairErrors(by.teams, problem.cannotOverlap ?? [], immovable);
}
