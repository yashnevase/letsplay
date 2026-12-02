/** Keep disruption repair in a draft and require independent validation before returning it. */
import { disruptProblem } from "./disruption";
import {
  frozen,
  optionReasons,
  placement,
  problemReasons,
  samePlacement,
} from "./problem";
import { possibleParticipants } from "./participants";
import { findRepair } from "./repair-search";
import { constraintErrors } from "./validate-constraints";
import { structureErrors } from "./validate-structure";
import type {
  Disruption,
  Options,
  Problem,
  Reason,
  RepairResult,
  Schedule,
  Violation,
} from "./types";
import { validateSchedule } from "./validate";

const PLACEMENT_CODES = new Set([
  "UNKNOWN_RESOURCE",
  "RESOURCE_OPENING",
  "RESOURCE_BLACKOUT",
  "TEAM_UNAVAILABLE",
  "RESOURCE_OVERLAP",
  "TEAM_OVERLAP",
  "TEAM_REST",
  "BRACKET_ORDER",
  "FORBIDDEN_OVERLAP",
]);

function failure(infeasible: Reason[]): RepairResult {
  return { ok: false, infeasible, moved: [] };
}

function hardViolations(problem: Problem, schedule: Schedule) {
  return validateSchedule(problem, schedule).filter(
    ({ severity }) => severity === "hard",
  );
}

function changed(before: Schedule, after: Schedule) {
  const original = new Map(before.map((match) => [match.id, match]));
  return after.flatMap((match) => {
    const previous = original.get(match.id);
    if (!previous || samePlacement(previous, match)) return [];
    return [
      { matchId: match.id, from: placement(previous), to: placement(match) },
    ];
  });
}

function affectedMatches(
  violations: Violation[],
  immutable: ReadonlySet<string>,
) {
  const damaged = new Set<string>();
  const required = new Set<string>();
  const blocked: Violation[] = [];
  for (const violation of violations) {
    const movable =
      violation.matchIds?.filter((id) => !immutable.has(id)) ?? [];
    if (!movable.length) blocked.push(violation);
    if (movable.length === 1) required.add(movable[0]!);
    for (const id of movable) damaged.add(id);
  }
  return { damaged, required, blocked };
}

function invalidRepair(problem: Problem, schedule: Schedule, options: Options) {
  const invalid = [...optionReasons(options), ...problemReasons(problem)];
  return invalid.length ? invalid : structureErrors(problem, schedule);
}

/** Produce a validated draft diff while retaining completed, live, and pinned fixtures. */
export function repair(
  problem: Problem,
  schedule: Schedule,
  disruption: Disruption,
  options: Options = { seed: 0 },
): RepairResult {
  const invalid = invalidRepair(problem, schedule, options);
  if (invalid.length) return failure(invalid);
  const revised = disruptProblem(problem, disruption);
  if (revised.reasons.length) return failure(revised.reasons);

  const immutable = new Set(
    [...(problem.locked ?? []), ...schedule.filter(frozen)].map(({ id }) => id),
  );
  const violations = [
    ...constraintErrors(
      revised.problem,
      schedule,
      possibleParticipants(schedule),
    ),
  ];
  const malformed = violations.filter(({ code }) => !PLACEMENT_CODES.has(code));
  if (malformed.length) return failure(malformed);
  const { blocked, damaged, required } = affectedMatches(violations, immutable);
  if (blocked.length)
    return failure([
      {
        code: "FROZEN_CONFLICT",
        message:
          "The current constraints conflict with frozen matches whose placements are fixed.",
      },
      ...blocked,
    ]);

  if (!damaged.size)
    return {
      ok: true,
      schedule: schedule.map((match) => ({ ...match })),
      moved: [],
    };
  const result = findRepair(
    revised.problem,
    schedule,
    damaged,
    immutable,
    required,
    options,
  );
  if (!result.ok) return failure(result.infeasible);
  const remaining = hardViolations(revised.problem, result.schedule);
  if (remaining.length) return failure(remaining);
  return { ...result, moved: changed(schedule, result.schedule) };
}
