/** Anchor public reads and booking writes to the same local business hours and slot units. */
import {
  DAY_MINUTES,
  KOLKATA_OFFSET_MINUTES,
  MINUTE_MS,
} from "../constants/discovery";

const supportedUnits = new Set([30, 60, 90]);
const localOffset = KOLKATA_OFFSET_MINUTES * MINUTE_MS;
export const LOCAL_DAY_MS = DAY_MINUTES * MINUTE_MS;
export const BOOKING_TIME_ZONE = "Asia/Kolkata";

export interface SlotSchedule {
  opensAt: number;
  closesAt: number;
  slotMinutes: number;
  price: number;
  peakStart: number | null;
  peakEnd: number | null;
  peakPrice: number | null;
}

/** Convert an ISO local date into its UTC starting instant. */
export const localMidnight = (date: string) =>
  Date.parse(date + "T00:00:00.000Z") - localOffset;
/** Get the local ISO date for a UTC instant. */
export const localDateAt = (instant: number) =>
  new Date(instant + localOffset).toISOString().slice(0, 10);

function validSchedule({ opensAt, closesAt, slotMinutes }: SlotSchedule) {
  return (
    supportedUnits.has(slotMinutes) &&
    opensAt >= 0 &&
    opensAt < DAY_MINUTES &&
    closesAt >= 0 &&
    closesAt <= DAY_MINUTES &&
    opensAt !== closesAt
  );
}

/** Generate starts on one calendar day, including units carried over from overnight hours. */
export function slotMinutesInDay(schedule: SlotSchedule) {
  const { opensAt, closesAt, slotMinutes } = schedule;
  const result: number[] = [];
  if (!validSchedule(schedule)) return result;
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

/** Return the configured integer price for the slot's local start. */
export function slotPrice(
  { peakStart, peakEnd, peakPrice, price }: SlotSchedule,
  minute: number,
) {
  if (peakStart === null || peakEnd === null || peakPrice === null)
    return price;
  const peak =
    peakStart <= peakEnd
      ? minute >= peakStart && minute < peakEnd
      : minute >= peakStart || minute < peakEnd;
  return peak ? peakPrice : price;
}
