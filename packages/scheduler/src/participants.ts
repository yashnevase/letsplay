/** Derive all possible participants from declared bracket links, independent of placement. */
import type { Match, Placement } from "./types";

type Entry = Omit<Match, keyof Placement>;

export const sourceIds = (match: Entry) =>
  [match.homeSourceMatchId, match.awaySourceMatchId].filter(
    (id): id is string => id !== undefined,
  );

export function possibleParticipants(fixtures: readonly Entry[]) {
  const fixturesById = new Map(
    fixtures.map((fixture) => [fixture.id, fixture]),
  );
  const participants = new Map<string, ReadonlySet<string>>();
  // The structural validator rejects invalid or non-earlier bracket links.
  const ordered = [...fixtures].sort((a, b) => a.round - b.round);
  for (const match of ordered) {
    const teams = new Set<string>();
    collectSide(match.homeTeamId, match.homeSourceMatchId, teams);
    collectSide(match.awayTeamId, match.awaySourceMatchId, teams);
    participants.set(match.id, teams);
  }
  return participants;

  function collectSide(
    team: string | null,
    source: string | undefined,
    result: Set<string>,
  ) {
    const winner = source && fixturesById.get(source)?.winnerId;
    if (winner) {
      result.add(winner);
      return;
    }
    if (source) {
      for (const possible of participants.get(source) ?? [])
        result.add(possible);
    }
    if (team) result.add(team);
  }
}

export function exclusiveTeams(pairs: readonly (readonly [string, string])[]) {
  const result = new Map<string, Set<string>>();
  for (const [a, b] of pairs) {
    const left = result.get(a) ?? new Set<string>();
    const right = result.get(b) ?? new Set<string>();
    left.add(b);
    right.add(a);
    result.set(a, left);
    result.set(b, right);
  }
  return result;
}
