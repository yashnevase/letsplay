/** Return only schedules that pass an independent review of the original constraints. */
import { pairings } from "./pairings";
import { DEFAULT_NODES, optionReasons, problemReasons } from "./problem";
import { solve } from "./solve";
import type { Options, Problem, ScheduleResult } from "./types";
import { validateSchedule } from "./validate";

/** Generate deterministic fixtures and placements with the supplied seed and earliest start. */
export function generate(
  problem: Problem,
  options: Options = { seed: 0 },
): ScheduleResult {
  const reasons = [...problemReasons(problem), ...optionReasons(options)];
  if (reasons.length) return { ok: false, infeasible: reasons };
  const { fixtures, reasons: fixtureReasons } = pairings(problem);
  if (fixtureReasons.length) return { ok: false, infeasible: fixtureReasons };
  const result = solve(problem, fixtures, problem.locked ?? [], options, {
    remaining: options.maxNodes ?? DEFAULT_NODES,
  });
  if (!result.ok) return result;
  const violations = validateSchedule(problem, result.schedule).filter(
    ({ severity }) => severity === "hard",
  );
  return violations.length ? { ok: false, infeasible: violations } : result;
}
