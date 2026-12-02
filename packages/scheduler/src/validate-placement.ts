/** Independently check each match against court opening, blackout, and team availability. */
import { MINUTE, overlaps, validWindow } from "./problem";
import { meetsBlackout } from "./availability";
import { hard } from "./violation";
import type { Match, Problem, Resource, Violation, Window } from "./types";

function legalOpening(resource: Resource, match: Match) {
  return resource.windows.some(
    (window) =>
      window.start <= match.start &&
      match.end <= window.end &&
      (resource.allowedStarts !== undefined ||
        (match.start - window.start) % MINUTE === 0),
  );
}

function resourceCheck(resource: Resource | undefined, match: Match) {
  if (!resource)
    return [
      hard(
        "UNKNOWN_RESOURCE",
        `Match ${match.id} uses unknown court ${match.resourceId}.`,
        match.id,
      ),
    ];
  const errors: Violation[] = [];
  if (
    !legalOpening(resource, match) ||
    (resource.allowedStarts && !resource.allowedStarts.includes(match.start))
  )
    errors.push(
      hard(
        "RESOURCE_OPENING",
        `Match ${match.id} is outside the opening grid for court ${resource.id}.`,
        match.id,
      ),
    );
  if (meetsBlackout(resource.blackouts ?? [], match))
    errors.push(
      hard(
        "RESOURCE_BLACKOUT",
        `Court ${resource.id} is unavailable during match ${match.id}.`,
        match.id,
      ),
    );
  return errors;
}

export function checkMatch(
  problem: Problem,
  match: Match,
  resource: Resource | undefined,
  unavailability: Map<string, readonly Window[]>,
  teams: ReadonlySet<string>,
) {
  const errors = resourceCheck(resource, match);
  if (
    !validWindow(match) ||
    match.end - match.start !== problem.matchMinutes * MINUTE
  )
    errors.push(
      hard(
        "MATCH_DURATION",
        `Match ${match.id} must last ${problem.matchMinutes} minutes.`,
        match.id,
      ),
    );
  for (const team of teams) {
    if (unavailability.get(team)?.some((window) => overlaps(window, match)))
      errors.push(
        hard(
          "TEAM_UNAVAILABLE",
          `Team ${team} is unavailable during match ${match.id}.`,
          match.id,
        ),
      );
  }
  return errors;
}
