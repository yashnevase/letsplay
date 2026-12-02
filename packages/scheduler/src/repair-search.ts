/** Search progressively wider move counts; current placements are preferred on every branch. */
import { DEFAULT_NODES, samePlacement } from "./problem";
import { solve } from "./solve";
import type { Options, Problem, Schedule, ScheduleResult } from "./types";

function moveCount(original: Schedule, result: Schedule) {
  const byId = new Map(original.map((match) => [match.id, match]));
  return result.filter((match) => {
    const before = byId.get(match.id);
    return before && !samePlacement(match, before);
  }).length;
}

export function findRepair(
  problem: Problem,
  schedule: Schedule,
  damaged: Set<string>,
  immutable: Set<string>,
  required: ReadonlySet<string>,
  options: Options,
): ScheduleResult {
  const total = options.maxNodes ?? DEFAULT_NODES;
  const localAllowance = Math.ceil(total / 2);
  const localBudget = { remaining: localAllowance };
  // First retain all untouched fixtures. This often proves minimality immediately.
  const local = solve(
    problem,
    schedule,
    schedule.filter(({ id }) => !damaged.has(id)),
    options,
    localBudget,
    schedule,
  );
  const localMoves = local.ok ? moveCount(schedule, local.schedule) : Infinity;
  if (localMoves === required.size) return local;

  const fixed = schedule.filter(({ id }) => immutable.has(id));
  const budget = { remaining: total - localAllowance + localBudget.remaining };
  const maxMoves = Math.min(schedule.length - fixed.length, localMoves - 1);
  let last = local;
  for (
    let count = required.size;
    count <= maxMoves && budget.remaining > 0;
    count++
  ) {
    last = solve(problem, schedule, fixed, options, budget, schedule, {
      count,
      required,
    });
    if (last.ok) return last;
    // These feasibility bounds do not depend on how many changes the search may make.
    if (last.infeasible.some(({ code }) => code !== "MATCH_CONSTRAINTS")) break;
  }
  return local.ok ? local : last;
}
