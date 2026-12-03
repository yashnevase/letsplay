/** Display shared booking controls with consistent timing and accessibility. */
import { Chip } from "./core";
import { formatTime, money, localDate } from "../../lib/format";
export type Slot = {
  startsAt: string;
  endsAt: string;
  pricePaise: number;
  status: string;
  secondsLeft?: number;
};
export function DateStrip({
  date,
  onChange,
}: {
  date: string;
  onChange: (date: string) => void;
}) {
  const days = Array.from({ length: 14 }, (_, index) =>
    localDate(new Date(Date.now() + 86_400_000 * index)),
  );
  return (
    <div
      className="flex gap-2 overflow-x-auto"
      aria-label="Choose a booking date"
    >
      {days.map((day) => (
        <button
          type="button"
          key={day}
          className={"button shrink-0 " + (day === date ? "primary" : "")}
          onClick={() => onChange(day)}
          aria-pressed={day === date}
        >
          {new Date(day + "T12:00:00Z").toLocaleDateString("en-IN", {
            day: "numeric",
            weekday: "short",
          })}
        </button>
      ))}
    </div>
  );
}
export function SlotCell({
  slot,
  selected,
  onClick,
}: {
  slot: Slot;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      data-status={slot.status}
      aria-pressed={selected}
      className="slot"
      disabled={slot.status !== "available"}
      onClick={onClick}
    >
      <strong>{formatTime(slot.startsAt)}</strong>
      <span className="text-sm">{money(slot.pricePaise)}</span>
      <small className="capitalize">
        {slot.status}
        {slot.secondsLeft !== undefined ? ` · ${slot.secondsLeft}s` : ""}
      </small>
    </button>
  );
}
export function Stepper({ step }: { step: number }) {
  return (
    <ol className="flex flex-wrap gap-2" aria-label="Checkout progress">
      {["Review", "Sign in", "Pay"].map((label, index) => (
        <li key={label} aria-current={index === step ? "step" : undefined}>
          {index === step ? (
            <Chip>{label}</Chip>
          ) : (
            <span className="muted inline-block py-2 px-2">{label}</span>
          )}
        </li>
      ))}
    </ol>
  );
}
