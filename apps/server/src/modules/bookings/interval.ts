/** Validate every unit against the published schedule before inserting locks. */
import { INT_MAX } from "../../constants/booking";
import { MINUTE_MS } from "../../constants/discovery";
import { AppError } from "../../lib/app-error";
import {
  LOCAL_DAY_MS,
  localDateAt,
  localMidnight,
  slotMinutesInDay,
  slotPrice,
  type SlotSchedule,
} from "../../lib/slot-grid";

/** Return the exact coordinates and total integer price of a legal, future interval. */
export function bookingInterval(
  schedule: SlotSchedule,
  start: Date,
  end: Date,
  now: Date,
) {
  const from = start.getTime();
  const duration = end.getTime() - from;
  const unit = schedule.slotMinutes * MINUTE_MS;
  const invalid = () =>
    new AppError(
      "VALIDATION",
      400,
      "Choose a future interval aligned to the resource schedule",
    );
  if (
    from <= now.getTime() ||
    duration <= 0 ||
    duration > LOCAL_DAY_MS ||
    duration % unit !== 0
  )
    throw invalid();

  const starts = slotMinutesInDay(schedule);
  const slots: Date[] = [];
  let amountPaise = 0;
  for (let instant = from; instant < end.getTime(); instant += unit) {
    const minute = (instant - localMidnight(localDateAt(instant))) / MINUTE_MS;
    if (!starts.includes(minute)) throw invalid();
    slots.push(new Date(instant));
    amountPaise += slotPrice(schedule, minute);
  }
  if (
    !Number.isInteger(amountPaise) ||
    amountPaise < 0 ||
    amountPaise > INT_MAX
  )
    throw new AppError("INVALID_STATE", 409, "Booking price is unavailable");
  return { slots, amountPaise };
}
