/** Render each local calendar day from one advisory snapshot, using live time for holds. */
import {
  DAY_MINUTES,
  KOLKATA_OFFSET_MINUTES,
  MINUTE_MS,
  SLOT_TTL_MS,
} from "../../constants/discovery";
import { AppError } from "../../lib/app-error";
import { createCache } from "../../lib/cache";
import { slotRepository } from "./repository";

type Snapshot = NonNullable<
  Awaited<ReturnType<ReturnType<typeof slotRepository>>>
>;
const readSnapshot = slotRepository();
const cache = createCache<Snapshot | null>();
const supportedUnits = new Set([30, 60, 90]);

function validSchedule({ opensAt, closesAt, slotMinutes }: Snapshot) {
  return (
    supportedUnits.has(slotMinutes) &&
    opensAt >= 0 &&
    opensAt < DAY_MINUTES &&
    closesAt >= 0 &&
    closesAt <= DAY_MINUTES &&
    opensAt !== closesAt
  );
}

function gridMinutes(snapshot: Snapshot) {
  const { opensAt, closesAt, slotMinutes } = snapshot;
  const result: number[] = [];
  if (!validSchedule(snapshot)) return result;
  const overnight = closesAt < opensAt;
  const end = overnight ? closesAt + DAY_MINUTES : closesAt;
  const openings = overnight ? [opensAt - DAY_MINUTES, opensAt] : [opensAt];
  for (const opening of openings) {
    for (
      let minute = opening;
      minute + slotMinutes <= opening - opensAt + end;
      minute += slotMinutes
    ) {
      if (minute >= 0 && minute < DAY_MINUTES) result.push(minute);
    }
  }
  return result;
}

function priceAt(snapshot: Snapshot, minute: number) {
  const { peakStart, peakEnd, peakPrice } = snapshot;
  if (peakStart === null || peakEnd === null || peakPrice === null)
    return snapshot.price;
  const peak =
    peakStart <= peakEnd
      ? minute >= peakStart && minute < peakEnd
      : minute >= peakStart || minute < peakEnd;
  return peak ? peakPrice : snapshot.price;
}

function availability(
  entry: Snapshot["occupied"][number] | undefined,
  start: number,
  now: number,
) {
  if (start <= now) return { status: "past" } as const;
  if (entry?.status === "confirmed") return { status: "booked" } as const;
  if (entry?.status === "held" && entry.expires !== null && entry.expires > now)
    return {
      status: "held",
      secondsLeft: Math.ceil((entry.expires - now) / 1000),
    } as const;
  return { status: "available" } as const;
}

export async function getSlots(id: string, date: string) {
  const start =
    Date.parse(date + "T00:00:00.000Z") - KOLKATA_OFFSET_MINUTES * MINUTE_MS;
  const end = start + DAY_MINUTES * MINUTE_MS;
  const snapshot = await cache.wrap(id + ":" + date, SLOT_TTL_MS, () =>
    readSnapshot(id, new Date(start), new Date(end)),
  );
  if (!snapshot) throw new AppError("NOT_FOUND", 404, "Resource not found");
  const now = Date.now();
  const occupancy = new Map(
    snapshot.occupied.map((entry) => [entry.start, entry]),
  );
  const slots = gridMinutes(snapshot).map((minute) => {
    const from = start + minute * MINUTE_MS;
    return {
      startsAt: new Date(from).toISOString(),
      endsAt: new Date(from + snapshot.slotMinutes * MINUTE_MS).toISOString(),
      pricePaise: priceAt(snapshot, minute),
      ...availability(occupancy.get(from), from, now),
    };
  });
  return {
    resourceId: id,
    date,
    timeZone: "Asia/Kolkata",
    slotMinutes: snapshot.slotMinutes,
    slots,
  };
}
