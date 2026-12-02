/** Search a bounded court assignment tree with a separate cap on displaced fixtures. */
import type { occupancy } from "./occupancy";
import type { Fixture } from "./pairings";
import { samePlacement } from "./problem";
import type { Placement } from "./types";

type Board = ReturnType<typeof occupancy>;

export interface Task {
  fixture: Fixture;
  domain: Placement[];
  original?: Placement;
}

interface Frame {
  task: Task;
  index: number;
  slot?: Placement;
}

export interface Budget {
  remaining: number;
}

export interface MoveLimit {
  count: number;
  required: ReadonlySet<string>;
}

const SAMPLE_SIZE = 4;

function choiceCount(
  task: Task,
  board: Board,
  sampleSize: number,
  budget: Budget,
) {
  let found = 0;
  for (const slot of task.domain) {
    if (budget.remaining === 0) break;
    budget.remaining--;
    if (board.permits(task.fixture.id, slot) && ++found >= sampleSize) break;
  }
  return found;
}

function choose(tasks: readonly Task[], board: Board, budget: Budget) {
  const ready = tasks.filter(
    ({ fixture }) => !board.assigned.has(fixture.id) && board.ready(fixture.id),
  );
  const round = Math.min(...ready.map(({ fixture }) => fixture.round));
  let choice: Task | undefined;
  let best = SAMPLE_SIZE + 1;
  // Favor the most constrained fixture in the earliest dependency-ready round.
  for (const task of ready) {
    if (!budget.remaining) break;
    if (task.fixture.round !== round) continue;
    const count = choiceCount(task, board, Math.min(best, SAMPLE_SIZE), budget);
    if (count >= best) continue;
    choice = task;
    best = count;
    if (best === 0) break;
  }
  return choice && { task: choice, index: best ? 0 : choice.domain.length };
}

function moved(task: Task, slot: Placement) {
  return task.original && !samePlacement(task.original, slot) ? 1 : 0;
}

function nextSlot(
  frame: Frame,
  board: Board,
  budget: Budget,
  canMove: boolean,
) {
  while (budget.remaining > 0 && frame.index < frame.task.domain.length) {
    budget.remaining--;
    const slot = frame.task.domain[frame.index++];
    if (!slot) break;
    // Repair domains always start with the original slot when it remains legal.
    if (!canMove && moved(frame.task, slot)) break;
    if (board.permits(frame.task.fixture.id, slot)) return slot;
  }
  return undefined;
}

function moveCounter(tasks: readonly Task[], limit?: MoveLimit) {
  let displaced = 0;
  let remaining = tasks.filter(({ fixture }) =>
    limit?.required.has(fixture.id),
  ).length;
  const required = (task: Task) =>
    Number(limit?.required.has(task.fixture.id) ?? false);
  return {
    update(task: Task, slot: Placement, change: number) {
      displaced += change * moved(task, slot);
      remaining -= change * required(task);
    },
    permits(task: Task) {
      return (
        displaced + remaining - required(task) < (limit?.count ?? Infinity)
      );
    },
  };
}

export function search(
  tasks: Task[],
  board: Board,
  budget: Budget,
  total: number,
  limit?: MoveLimit,
) {
  const first = choose(tasks, board, budget);
  if (!first) return undefined;
  const stack: Frame[] = [first];
  let blocked = first.task;
  const counter = moveCounter(tasks, limit);
  while (stack.length && budget.remaining > 0) {
    const frame = stack[stack.length - 1];
    if (!frame) break;
    const id = frame.task.fixture.id;
    if (frame.slot) {
      board.remove(id, frame.slot);
      counter.update(frame.task, frame.slot, -1);
    }
    frame.slot = nextSlot(frame, board, budget, counter.permits(frame.task));
    if (!frame.slot) {
      blocked = frame.task;
      stack.pop();
      continue;
    }
    board.add(id, frame.slot);
    if (board.assigned.size === total) return undefined;
    counter.update(frame.task, frame.slot, 1);
    const next = choose(tasks, board, budget);
    if (next) stack.push(next);
  }
  return blocked;
}
