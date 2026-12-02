/** Construct legal search domains and name the constraints that prevent assignment. */
import {
  search,
  type Budget,
  type MoveLimit,
  type Task,
} from "./assignment-search";
import { candidates, courtCapacity, fixtureDomain } from "./candidates";
import { occupancy } from "./occupancy";
import type { Fixture } from "./pairings";
import { MINUTE, overlaps, placement } from "./problem";
import type {
  Options,
  Placement,
  Problem,
  Reason,
  Schedule,
  ScheduleResult,
} from "./types";

type Board = ReturnType<typeof occupancy>;
const MAX_DOMAIN_ENTRIES = 2_000_000;

function failure(code: string, message: string): ScheduleResult {
  return { ok: false, infeasible: [{ code, message }] };
}

function availableCapacity(slots: Placement[], anchors: Schedule) {
  return courtCapacity(
    slots.filter(
      (slot) =>
        !anchors.some(
          (anchor) =>
            slot.resourceId === anchor.resourceId && overlaps(slot, anchor),
        ),
    ),
  );
}

function restCapacity(
  tasks: Task[],
  board: Board,
  problem: Problem,
  slots: Placement[],
): Reason | undefined {
  const rest = problem.restMinutes * MINUTE;
  for (const team of problem.teams) {
    const appearances = tasks.filter(({ fixture }) =>
      board.participants.get(fixture.id)?.has(team.id),
    );
    if (appearances.length < 2) continue;
    // Each appearance has equal duration, so greedily counting spaced starts is a safe upper bound.
    let count = 0;
    let earliest = -Infinity;
    for (const slot of slots) {
      if (slot.start < earliest) continue;
      if (team.unavailable?.some((window) => overlaps(window, slot))) continue;
      count++;
      if (count === appearances.length) break;
      earliest = slot.end + rest;
    }
    if (count < appearances.length)
      return {
        code: "TEAM_REST_CAPACITY",
        message: `Team ${team.id} can fit only ${count} appearances with ${problem.restMinutes} minutes of rest, but needs up to ${appearances.length}.`,
      };
  }
  return undefined;
}

function result(fixtures: readonly Fixture[], board: Board): ScheduleResult {
  const schedule = fixtures.flatMap((fixture) => {
    const slot = board.assigned.get(fixture.id);
    return slot ? [{ ...fixture, ...placement(slot) }] : [];
  });
  return { ok: true, schedule };
}

export function solve(
  problem: Problem,
  fixtures: readonly Fixture[],
  anchors: Schedule,
  options: Options,
  budget: Budget,
  original: Schedule = [],
  limit?: MoveLimit,
): ScheduleResult {
  const board = occupancy(problem, fixtures, anchors);
  const pending = fixtures.filter(({ id }) => !board.assigned.has(id));
  if (!pending.length) return result(fixtures, board);
  const pool = candidates(problem, options);
  if (pool.reason) return { ok: false, infeasible: [pool.reason] };
  const capacity = availableCapacity(pool.slots, anchors);
  if (capacity < pending.length)
    return failure(
      "COURT_CAPACITY",
      `Only ${capacity} non-overlapping court slots are available for ${pending.length} remaining fixtures.`,
    );
  if (pool.slots.length * pending.length > MAX_DOMAIN_ENTRIES)
    return failure(
      "SEARCH_LIMIT",
      "The court grid and fixture count exceed the search budget. Shorten the scheduling window or reduce the eligible courts.",
    );

  const previous = new Map(original.map((match) => [match.id, match]));
  const tasks = pending.map((fixture) => {
    const original = previous.get(fixture.id);
    return {
      fixture,
      original,
      domain: fixtureDomain(
        pool.slots,
        problem,
        board.participants.get(fixture.id) ?? new Set(),
        original,
      ),
    };
  });
  const rest = restCapacity(tasks, board, problem, pool.slots);
  if (rest) return { ok: false, infeasible: [rest] };
  return assign(fixtures, tasks, board, budget, limit);
}

function assign(
  fixtures: readonly Fixture[],
  tasks: Task[],
  board: Board,
  budget: Budget,
  limit?: MoveLimit,
) {
  const empty = tasks.find(({ domain }) => domain.length === 0);
  if (empty)
    return failure(
      "MATCH_AVAILABILITY",
      `Match ${empty.fixture.id} has no court start compatible with its teams' availability.`,
    );
  const blocked = search(tasks, board, budget, fixtures.length, limit);
  if (board.assigned.size === fixtures.length) return result(fixtures, board);
  if (budget.remaining === 0)
    return failure(
      "SEARCH_LIMIT",
      "The search budget was exhausted before finding a schedule. Increase the budget or widen the legal court grid.",
    );
  const id = blocked?.fixture.id ?? tasks[0]?.fixture.id;
  return failure(
    "MATCH_CONSTRAINTS",
    `Match ${id} cannot fit the court grid alongside team rest, team overlap rules, and bracket order.`,
  );
}
