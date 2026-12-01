/** Suggest complete nearby intervals using a fresh read after a rejected reservation. */
import { MAX_SLOT_ALTERNATIVES } from "../../constants/booking";
import { logger } from "../../lib/logger";
import { LOCAL_DAY_MS, localDateAt } from "../../lib/slot-grid";
import { getSlots } from "../slots/service";

export async function nearbyAlternatives(
  resourceId: string,
  startsAt: Date,
  endsAt: Date,
) {
  const from = startsAt.getTime();
  const duration = endsAt.getTime() - from;
  try {
    const grids = await Promise.all(
      [0, 1].map((offset) =>
        getSlots(resourceId, localDateAt(from + offset * LOCAL_DAY_MS), true),
      ),
    );
    const available = new Map(
      grids
        .flatMap((grid) => grid.slots)
        .filter((slot) => slot.status === "available")
        .map((slot) => [Date.parse(slot.startsAt), slot]),
    );
    const candidates = [...available.keys()].sort(
      (a, b) => Math.abs(a - from) - Math.abs(b - from) || a - b,
    );
    return candidates
      .flatMap((start) => {
        let end = start;
        let amountPaise = 0;
        while (end < start + duration) {
          const slot = available.get(end);
          if (!slot) return [];
          end = Date.parse(slot.endsAt);
          amountPaise += slot.pricePaise;
        }
        if (end !== start + duration) return [];
        return [
          {
            startsAt: new Date(start).toISOString(),
            endsAt: new Date(end).toISOString(),
            amountPaise,
          },
        ];
      })
      .slice(0, MAX_SLOT_ALTERNATIVES);
  } catch {
    // An unavailable hint must not turn an already resolved conflict into a server error.
    logger.warn({ resourceId }, "slot alternatives unavailable");
    return [];
  }
}
