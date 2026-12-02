/** Validate shared input facts and apply disruptions without changing caller data. */
import type {
  Match,
  Options,
  Placement,
  Problem,
  Reason,
  Window,
} from "./types";

export const MINUTE = 60_000;
export const DEFAULT_NODES = 500_000;
const MAX_NODES = 2_000_000;
const MAX_TEAMS = 128;
const MAX_MINUTES = 365 * 24 * 60;

export const instant = (value: number) =>
  Number.isSafeInteger(value) && Math.abs(value) <= 8.64e15;
export const validWindow = ({ start, end }: Window) =>
  instant(start) && instant(end) && end > start;
export const overlaps = (a: Window, b: Window) =>
  a.start < b.end && b.start < a.end;
export const frozen = (match: Match) =>
  match.isPinned === true ||
  match.status === "completed" ||
  match.status === "live";
export const placement = ({
  resourceId,
  start,
  end,
}: Placement): Placement => ({ resourceId, start, end });
export const samePlacement = (a: Placement, b: Placement) =>
  a.resourceId === b.resourceId && a.start === b.start && a.end === b.end;

function invalidIds(records: readonly { id: string }[]) {
  return (
    records.some((record) => !record.id) ||
    new Set(records.map((record) => record.id)).size !== records.length
  );
}

function validMinutes(value: number, minimum: number) {
  return (
    Number.isSafeInteger(value) && value >= minimum && value <= MAX_MINUTES
  );
}

function resourceProblems(problem: Problem): Reason[] {
  const reasons: Reason[] = [];
  if (problem.resources.length === 0)
    reasons.push({
      code: "NO_RESOURCES",
      message: "At least one court is required.",
    });
  if (invalidIds(problem.resources))
    reasons.push({
      code: "RESOURCE_IDS",
      message: "Resource identifiers must be nonempty and unique.",
    });
  for (const resource of problem.resources) {
    const windows = [...resource.windows, ...(resource.blackouts ?? [])];
    if (windows.some((window) => !validWindow(window)))
      reasons.push({
        code: "RESOURCE_WINDOW",
        message: `Court ${resource.id} has an invalid time window.`,
      });
    if (resource.allowedStarts?.some((start) => !instant(start)))
      reasons.push({
        code: "RESOURCE_START",
        message: `Court ${resource.id} has an invalid legal start.`,
      });
  }
  return reasons;
}

function teamProblems(problem: Problem): Reason[] {
  const reasons: Reason[] = [];
  if (problem.teams.length < 2 || problem.teams.length > MAX_TEAMS)
    reasons.push({
      code: "TEAM_COUNT",
      message: `Schedule between 2 and ${MAX_TEAMS} teams.`,
    });
  if (invalidIds(problem.teams))
    reasons.push({
      code: "TEAM_IDS",
      message: "Team identifiers must be nonempty and unique.",
    });
  for (const team of problem.teams) {
    if (team.unavailable?.some((window) => !validWindow(window)))
      reasons.push({
        code: "TEAM_WINDOW",
        message: `Team ${team.id} has an invalid unavailability window.`,
      });
  }
  return [...reasons, ...pairProblems(problem)];
}

function pairProblems(problem: Problem) {
  const reasons: Reason[] = [];
  const ids = new Set(problem.teams.map((team) => team.id));
  for (const [left, right] of problem.cannotOverlap ?? []) {
    if (!ids.has(left) || !ids.has(right) || left === right)
      reasons.push({
        code: "TEAM_PAIR",
        message: `Cannot-overlap pair ${left}/${right} must name two known teams.`,
      });
  }
  return reasons;
}

export function problemReasons(problem: Problem): Reason[] {
  const reasons = [...teamProblems(problem), ...resourceProblems(problem)];
  if (!["round_robin", "knockout"].includes(problem.format))
    reasons.push({
      code: "FORMAT",
      message: "Choose round_robin or knockout.",
    });
  if (
    !validMinutes(problem.matchMinutes, 1) ||
    !validMinutes(problem.restMinutes, 0)
  )
    reasons.push({
      code: "DURATION",
      message:
        "Match duration and rest must be whole minutes within the supported range.",
    });
  if (invalidIds(problem.locked ?? []))
    reasons.push({
      code: "LOCKED_IDS",
      message: "Locked match identifiers must be nonempty and unique.",
    });
  return reasons;
}

export function optionReasons(options: Options): Reason[] {
  const reasons: Reason[] = [];
  if (!Number.isSafeInteger(options.seed))
    reasons.push({ code: "SEED", message: "The seed must be a safe integer." });
  if (options.now !== undefined && !instant(options.now))
    reasons.push({
      code: "CLOCK",
      message: "The injected clock must be a UTC millisecond instant.",
    });
  const limit = options.maxNodes ?? DEFAULT_NODES;
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > MAX_NODES)
    reasons.push({
      code: "SEARCH_BUDGET",
      message: `Search budget must be between 1 and ${MAX_NODES} nodes.`,
    });
  return reasons;
}
