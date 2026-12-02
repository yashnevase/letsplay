/** Enumerate legal starts once and use a seed only to order equivalent courts. */

import { MINUTE, instant, overlaps } from "./problem";
import { meetsBlackout, mergeWindows } from "./availability";
import type { Options, Placement, Problem, Reason, Resource } from "./types";

const MAX_STARTS = 100_000;

function rank(id: string, seed: number) {
  let hash = (seed ^ Math.floor(seed / 2 ** 32)) >>> 0;
  for (let index = 0; index < id.length; index++)
    hash = Math.imul(hash ^ id.charCodeAt(index), 0x45d9f3b);
  return (hash ^ (hash >>> 16)) >>> 0;
}

function* legalStarts(resource: Resource, duration: number, now: number) {
  if (resource.allowedStarts) {
    yield* resource.allowedStarts;
    return;
  }
  for (const { start, end } of resource.windows) {
    const first =
      start + Math.max(0, Math.ceil((now - start) / MINUTE)) * MINUTE;
    for (let time = first; time + duration <= end; time += MINUTE) yield time;
  }
}

function fits(placement: Placement, resource: Resource) {
  return (
    instant(placement.end) &&
    resource.windows.some(
      ({ start, end }) => placement.start >= start && placement.end <= end,
    ) &&
    !meetsBlackout(resource.blackouts ?? [], placement)
  );
}

export function candidates(
  problem: Problem,
  options: Options,
): { slots: Placement[]; reason?: Reason } {
  const slots: Placement[] = [];
  const now = options.now ?? -Infinity;
  const duration = problem.matchMinutes * MINUTE;
  const ranks = new Map(
    problem.resources.map(({ id }) => [id, rank(id, options.seed)]),
  );
  let attempts = 0;
  for (const court of problem.resources) {
    const resource = {
      ...court,
      blackouts: mergeWindows(court.blackouts ?? []),
    };
    const seen = new Set<number>();
    for (const start of legalStarts(resource, duration, now)) {
      if (++attempts > MAX_STARTS)
        return {
          slots: [],
          reason: {
            code: "SEARCH_LIMIT",
            message:
              "The time horizon exceeds 100,000 starts. Supply an explicit court grid or shorter windows.",
          },
        };
      const slot = { resourceId: resource.id, start, end: start + duration };
      if (start < now || seen.has(start) || !fits(slot, resource)) continue;
      seen.add(start);
      slots.push(slot);
    }
  }
  slots.sort(
    (a, b) =>
      a.start - b.start ||
      (ranks.get(a.resourceId) ?? 0) - (ranks.get(b.resourceId) ?? 0) ||
      (a.resourceId < b.resourceId ? -1 : 1),
  );
  return { slots };
}

export function courtCapacity(slots: readonly Placement[]) {
  const occupiedUntil = new Map<string, number>();
  let capacity = 0;
  for (const slot of slots) {
    if (slot.start < (occupiedUntil.get(slot.resourceId) ?? -Infinity))
      continue;
    occupiedUntil.set(slot.resourceId, slot.end);
    capacity++;
  }
  return capacity;
}

export function fixtureDomain(
  slots: Placement[],
  problem: Problem,
  teams: ReadonlySet<string>,
  original?: Placement,
) {
  const unavailable = problem.teams.flatMap((team) =>
    teams.has(team.id) ? (team.unavailable ?? []) : [],
  );
  const domain = unavailable.length
    ? slots.filter(
        (slot) => !unavailable.some((window) => overlaps(slot, window)),
      )
    : slots;
  if (!original) return domain;
  const shift = (slot: Placement) => Math.abs(slot.start - original.start);
  const courtChange = (slot: Placement) =>
    Number(slot.resourceId !== original.resourceId);
  return [...domain].sort(
    (a, b) => shift(a) - shift(b) || courtChange(a) - courtChange(b),
  );
}
