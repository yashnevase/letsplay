/** Apply validated blackout and unavailability windows to a copy of the scheduling problem. */
import { validWindow } from "./problem";
import type { Disruption, Problem, Reason, Window } from "./types";

function newWindows(
  entries: readonly { id: string; window: Window }[],
  known: Set<string>,
  kind: string,
) {
  const windows = new Map<string, Window[]>();
  const reasons: Reason[] = [];
  for (const { id, window } of entries) {
    if (!known.has(id) || !validWindow(window)) {
      reasons.push({
        code: "DISRUPTION",
        message: `Invalid ${kind} disruption for ${id}.`,
      });
      continue;
    }
    const previous = windows.get(id) ?? [];
    windows.set(id, [...previous, { ...window }]);
  }
  return { windows, reasons };
}

export function disruptProblem(problem: Problem, disruption: Disruption) {
  const courts = newWindows(
    (disruption.resourceBlackouts ?? []).map(({ resourceId: id, window }) => ({
      id,
      window,
    })),
    new Set(problem.resources.map(({ id }) => id)),
    "court",
  );
  const teams = newWindows(
    (disruption.teamUnavailability ?? []).map(({ teamId: id, window }) => ({
      id,
      window,
    })),
    new Set(problem.teams.map(({ id }) => id)),
    "team",
  );
  const revised: Problem = {
    ...problem,
    resources: problem.resources.map((resource) => ({
      ...resource,
      blackouts: [
        ...(resource.blackouts ?? []),
        ...(courts.windows.get(resource.id) ?? []),
      ],
    })),
    teams: problem.teams.map((team) => ({
      ...team,
      unavailable: [
        ...(team.unavailable ?? []),
        ...(teams.windows.get(team.id) ?? []),
      ],
    })),
  };
  return { problem: revised, reasons: [...courts.reasons, ...teams.reasons] };
}
