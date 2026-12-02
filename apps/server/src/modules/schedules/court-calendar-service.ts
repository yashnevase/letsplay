/** Align tournament reservations to the booking grid and preserve historical coordinates. */
import type { Resource, Schedule, Window } from "@letsplay/scheduler";
import { MINUTE_MS } from "../../constants/discovery";
import { LOCAL_DAY_MS, slotMinutesInDay } from "../../lib/slot-grid";
import type { ResourceFacts, TournamentFacts } from "./repository";

function bookable(resource: ResourceFacts, tournament: TournamentFacts) {
  return (
    resource.isActive &&
    resource.sportId === tournament.sportId &&
    resource.venue.ownerId === tournament.ownerId &&
    (!tournament.venueId || tournament.venueId === resource.venue.id) &&
    resource.venue.status === "approved" &&
    resource.venue.deletedAt === null &&
    resource.venue.city.isActive
  );
}

function slotFitsGrid(unit: number, duration: number) {
  return unit > 0 && duration > 0 && duration % unit === 0;
}

function resourceGrid(
  resource: ResourceFacts,
  range: Window,
  matchMinutes: number,
) {
  const windows: Window[] = [];
  const allowedStarts: number[] = [];
  const unit = resource.slotMinutes * MINUTE_MS;
  const duration = matchMinutes * MINUTE_MS;
  if (!slotFitsGrid(unit, duration)) return { windows, allowedStarts };
  const starts = slotMinutesInDay({
    opensAt: resource.opensAtMinutes,
    closesAt: resource.closesAtMinutes,
    slotMinutes: resource.slotMinutes,
    price: 0,
    peakStart: null,
    peakEnd: null,
    peakPrice: null,
  });
  for (let day = range.start; day < range.end; day += LOCAL_DAY_MS) {
    for (const minute of starts) {
      const start = day + minute * MINUTE_MS;
      if (start + unit > range.end) continue;
      const last = windows.at(-1);
      if (last?.end === start) last.end += unit;
      else windows.push({ start, end: start + unit });
    }
  }
  for (const window of windows) {
    for (
      let start = window.start;
      start + duration <= window.end;
      start += unit
    )
      allowedStarts.push(start);
  }
  return { windows, allowedStarts };
}

/** Provide current starts separately so historical exceptions cannot reserve new slots. */
export function courtCalendar(
  facts: ResourceFacts[],
  tournament: TournamentFacts,
  range: Window,
  locked: Schedule,
) {
  const gridStarts = new Map<string, Set<number>>();
  const resources: Resource[] = facts.map((item) => {
    const grid = bookable(item, tournament)
      ? resourceGrid(item, range, tournament.matchMinutes)
      : { windows: [], allowedStarts: [] };
    gridStarts.set(item.id, new Set(grid.allowedStarts));
    const history = locked.filter((match) => match.resourceId === item.id);
    return {
      id: item.id,
      windows: [
        ...grid.windows,
        ...history.map(({ start, end }) => ({ start, end })),
      ],
      allowedStarts: [
        ...new Set([
          ...grid.allowedStarts,
          ...history.map((match) => match.start),
        ]),
      ],
    };
  });
  return { resources, gridStarts };
}
