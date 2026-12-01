/** Render each local calendar day from one advisory snapshot, using live time for holds. */
import { MINUTE_MS, SLOT_TTL_MS } from "../../constants/discovery";
import { BOOKING_STATUS } from "../../constants/booking";
import {
  BOOKING_TIME_ZONE,
  LOCAL_DAY_MS,
  localMidnight,
  slotMinutesInDay,
  slotPrice,
} from "../../lib/slot-grid";
import { AppError } from "../../lib/app-error";
import { createCache } from "../../lib/cache";
import { slotRepository } from "./repository";

type Snapshot = NonNullable<
  Awaited<ReturnType<ReturnType<typeof slotRepository>>>
>;
const readSnapshot = slotRepository();
const cache = createCache<Snapshot | null>();
function availability(
  entry: Snapshot["occupied"][number] | undefined,
  start: number,
  now: number,
) {
  if (start <= now) return { status: "past" } as const;
  if (entry?.status === BOOKING_STATUS.confirmed)
    return { status: "booked" } as const;
  if (
    entry?.status === BOOKING_STATUS.held &&
    entry.expires !== null &&
    entry.expires > now
  )
    return {
      status: "held",
      secondsLeft: Math.ceil((entry.expires - now) / 1000),
    } as const;
  return { status: "available" } as const;
}

export async function getSlots(id: string, date: string, fresh = false) {
  const start = localMidnight(date);
  const end = start + LOCAL_DAY_MS;
  const load = () => readSnapshot(id, new Date(start), new Date(end));
  const snapshot = fresh
    ? await load()
    : await cache.wrap(id + ":" + date, SLOT_TTL_MS, load);
  if (!snapshot) throw new AppError("NOT_FOUND", 404, "Resource not found");
  const now = Date.now();
  const occupancy = new Map(
    snapshot.occupied.map((entry) => [entry.start, entry]),
  );
  const slots = slotMinutesInDay(snapshot).map((minute) => {
    const from = start + minute * MINUTE_MS;
    return {
      startsAt: new Date(from).toISOString(),
      endsAt: new Date(from + snapshot.slotMinutes * MINUTE_MS).toISOString(),
      pricePaise: slotPrice(snapshot, minute),
      ...availability(occupancy.get(from), from, now),
    };
  });
  return {
    resourceId: id,
    date,
    timeZone: BOOKING_TIME_ZONE,
    slotMinutes: snapshot.slotMinutes,
    slots,
  };
}
