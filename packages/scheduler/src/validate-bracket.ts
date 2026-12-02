/** Inspect bracket edges, byes, winners, and final topology without relying on generation. */
import { hard } from "./violation";
import type { Match, Schedule, Violation } from "./types";

function keepFirst(
  values: Map<string, string>,
  key: string,
  matchId: string,
  error: (previous: string) => Violation,
  errors: Violation[],
) {
  const previous = values.get(key);
  if (previous !== undefined) errors.push(error(previous));
  else values.set(key, matchId);
}

export function knockoutErrors(teamIds: Set<string>, schedule: Schedule) {
  const errors: Violation[] = [];
  const byId = new Map(schedule.map((match) => [match.id, match]));
  const starts = new Map<string, string>();
  const advances = new Map<string, string>();
  for (const match of schedule) {
    const home = checkSide(match, match.homeTeamId, match.homeSourceMatchId);
    const away = checkSide(match, match.awayTeamId, match.awaySourceMatchId);
    if (
      match.winnerId &&
      (match.status !== "completed" || ![home, away].includes(match.winnerId))
    )
      errors.push(
        hard("WINNER", `Match ${match.id} has an invalid winner.`, match.id),
      );
  }
  for (const id of teamIds) {
    if (!starts.has(id))
      errors.push(hard("BRACKET_TEAM", `Team ${id} has no bracket entry.`));
  }
  const finals = schedule.filter((match) => !advances.has(match.id));
  if (finals.length !== 1)
    errors.push(
      hard(
        "BRACKET_FINAL",
        "The knockout bracket must feed exactly one final.",
        ...finals.map(({ id }) => id),
      ),
    );
  return errors;

  function checkSide(
    match: Match,
    team: string | null,
    sourceId: string | undefined,
  ) {
    if (!sourceId) {
      if (!team || !teamIds.has(team)) {
        errors.push(
          hard(
            "BRACKET_TEAM",
            `Match ${match.id} has an unknown or missing bracket entrant.`,
            match.id,
          ),
        );
      } else {
        keepFirst(
          starts,
          team,
          match.id,
          (id) =>
            hard(
              "BRACKET_TEAM",
              `Team ${team} enters the bracket more than once.`,
              id,
              match.id,
            ),
          errors,
        );
      }
      return team;
    }
    const source = byId.get(sourceId);
    if (!source || source.round >= match.round) {
      errors.push(
        hard(
          "BRACKET_SOURCE",
          `Match ${match.id} needs an earlier feeder match for ${sourceId}.`,
          match.id,
          sourceId,
        ),
      );
      return;
    }
    keepFirst(
      advances,
      sourceId,
      match.id,
      (id) =>
        hard(
          "BRACKET_ADVANCES",
          `Winner of ${sourceId} advances more than once.`,
          sourceId,
          id,
          match.id,
        ),
      errors,
    );
    if (team !== null && team !== source.winnerId)
      errors.push(
        hard(
          "BRACKET_RESOLUTION",
          `Match ${match.id} must use the winner of ${sourceId}.`,
          match.id,
          sourceId,
        ),
      );
    return source.winnerId;
  }
}
