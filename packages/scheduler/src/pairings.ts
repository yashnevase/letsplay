/** Create fixture identities before assignment so resource changes never rename matches. */
import type { Match, Placement, Problem, Reason } from "./types";

export type Fixture = Omit<Match, keyof Placement>;
type Side = { team: string | null; source?: string };

function orient(left: string, right: string, ranks: Map<string, number>) {
  const a = ranks.get(left) ?? 0;
  const b = ranks.get(right) ?? 0;
  const distance = (b - a + ranks.size) % ranks.size;
  const leftHome =
    distance < ranks.size / 2 || (distance === ranks.size / 2 && a < b);
  return leftHome ? ([left, right] as const) : ([right, left] as const);
}

function roundRobin(teams: readonly string[]): Fixture[] {
  const ring: (string | null)[] = [...teams];
  if (ring.length % 2) ring.push(null);
  const ranks = new Map(teams.map((id, rank) => [id, rank]));
  const matches: Fixture[] = [];
  for (let round = 1; round < ring.length; round++) {
    for (let position = 0; position < ring.length / 2; position++) {
      const left = ring[position];
      const right = ring[ring.length - position - 1];
      if (left && right) {
        const [homeTeamId, awayTeamId] = orient(left, right, ranks);
        matches.push({
          id: `rr-${round}-${position + 1}`,
          round,
          homeTeamId,
          awayTeamId,
        });
      }
    }
    const last = ring.pop();
    ring.splice(1, 0, last ?? null);
  }
  return matches;
}

function seeds(teamCount: number) {
  let positions = [1, 2];
  while (positions.length < teamCount) {
    const next = positions.length * 2 + 1;
    positions = positions.flatMap((rank) => [rank, next - rank]);
  }
  return positions;
}

function knockout(teams: readonly string[]): Fixture[] {
  let level = seeds(teams.length).map((rank): Side | undefined => {
    const team = teams[rank - 1];
    return team ? { team } : undefined;
  });
  const matches: Fixture[] = [];
  for (let round = 1; level.length > 1; round++) {
    const next: (Side | undefined)[] = [];
    for (let position = 0; position < level.length / 2; position++) {
      const left = level[position * 2];
      const right = level[position * 2 + 1];
      if (!left || !right) {
        next.push(left ?? right);
        continue;
      }
      const id = `ko-${round}-${position + 1}`;
      matches.push({
        id,
        round,
        homeTeamId: left.team,
        awayTeamId: right.team,
        ...(left.source ? { homeSourceMatchId: left.source } : {}),
        ...(right.source ? { awaySourceMatchId: right.source } : {}),
      });
      next.push({ team: null, source: id });
    }
    level = next;
  }
  return matches;
}

function fixtureKey(format: Problem["format"], match: Fixture) {
  return format === "round_robin"
    ? JSON.stringify([match.homeTeamId, match.awayTeamId].sort())
    : match.id;
}

function resolveWinnerSides(fixtures: Fixture[]) {
  const winners = new Map(
    fixtures.map((fixture) => [fixture.id, fixture.winnerId]),
  );
  return fixtures.map((fixture) => ({
    ...fixture,
    homeTeamId: fixture.homeSourceMatchId
      ? (winners.get(fixture.homeSourceMatchId) ?? fixture.homeTeamId)
      : fixture.homeTeamId,
    awayTeamId: fixture.awaySourceMatchId
      ? (winners.get(fixture.awaySourceMatchId) ?? fixture.awayTeamId)
      : fixture.awayTeamId,
  }));
}

export function pairings(problem: Problem): {
  fixtures: Fixture[];
  reasons: Reason[];
} {
  const teams = problem.teams.map((team) => team.id);
  const generated =
    problem.format === "round_robin" ? roundRobin(teams) : knockout(teams);
  const locks = new Map(
    (problem.locked ?? []).map((match) => [
      fixtureKey(problem.format, match),
      match,
    ]),
  );
  const fixtures = generated.map((fixture) => {
    const key = fixtureKey(problem.format, fixture);
    const preserved = locks.get(key);
    if (!preserved) return fixture;
    locks.delete(key);
    return preserved;
  });
  const reasons = [...locks.values()].map((match): Reason => ({
    code: "LOCKED_FIXTURE",
    message: `Locked match ${match.id} does not correspond to a fixture in this tournament.`,
  }));
  return { fixtures: resolveWinnerSides(fixtures), reasons };
}
