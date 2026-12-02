/** Preserve existing fixture identity and distinguish placement edits from sporting results. */
import type { Match, Schedule, Violation } from "@letsplay/scheduler";
import { MATCH_STATUS } from "../../constants/schedule";
import { AppError } from "../../lib/app-error";
import { createId } from "../../lib/ids";

const invalidFixture = () =>
  new AppError(
    "SCHEDULE_INVALID",
    409,
    "Draft changes published fixture identities or results",
  );

/** Determine whether a fixture needs a new court reservation. */
export function changedPlacement(next: Match, previous?: Match) {
  return (
    !previous ||
    next.resourceId !== previous.resourceId ||
    next.start !== previous.start ||
    next.end !== previous.end
  );
}

function sameResult(next: Match, previous: Match) {
  return (
    (next.status ?? previous.status) === previous.status &&
    (next.isPinned ?? previous.isPinned) === previous.isPinned &&
    (next.winnerId ?? previous.winnerId) === previous.winnerId
  );
}

function sameFixture(next: Match, previous: Match) {
  return (
    next.round === previous.round &&
    next.homeTeamId === previous.homeTeamId &&
    next.awayTeamId === previous.awayTeamId &&
    next.homeSourceMatchId === previous.homeSourceMatchId &&
    next.awaySourceMatchId === previous.awaySourceMatchId &&
    sameResult(next, previous)
  );
}

export function trustedDraft(
  draft: Schedule,
  published: ReadonlyMap<string, Match>,
): Match[] {
  if (!published.size)
    return draft.map((match) => {
      if (
        (match.status && match.status !== MATCH_STATUS.scheduled) ||
        match.winnerId
      )
        throw invalidFixture();
      return {
        ...match,
        status: MATCH_STATUS.scheduled,
        isPinned: match.isPinned ?? false,
      };
    });
  if (draft.length !== published.size) throw invalidFixture();
  return draft.map((match) => {
    const existing = published.get(match.id);
    if (!existing || !sameFixture(match, existing)) throw invalidFixture();
    return {
      ...existing,
      resourceId: match.resourceId,
      start: match.start,
      end: match.end,
    };
  });
}

export function placementErrors(
  matches: Schedule,
  starts: ReadonlyMap<string, ReadonlySet<number>>,
  now: Date,
): Violation[] {
  return matches.flatMap((match) => {
    const allowed = starts.get(match.resourceId)?.has(match.start);
    if (allowed && match.start >= now.getTime()) return [];
    return [
      {
        severity: "hard",
        code: "BOOKING_GRID",
        message:
          "New placements must use an available future booking grid start.",
        matchIds: [match.id],
      },
    ];
  });
}

export function allocateMatchIds(matches: Schedule): Match[] {
  const ids = new Map(matches.map((match) => [match.id, createId()]));
  return matches.map((match) => ({
    ...match,
    id: ids.get(match.id)!,
    homeSourceMatchId:
      match.homeSourceMatchId && ids.get(match.homeSourceMatchId),
    awaySourceMatchId:
      match.awaySourceMatchId && ids.get(match.awaySourceMatchId),
  }));
}
