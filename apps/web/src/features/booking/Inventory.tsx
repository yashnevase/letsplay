/** Render the court grid and checkout selection independently of polling. */
import type { UseQueryResult } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { SlotCell, type Slot } from "../../components/ui/booking";
import { EmptyState, QueryState } from "../../components/ui/core";
import { formatDay, formatTime, money } from "../../lib/format";
export function Grid({
  date,
  slots,
  picked,
  select,
}: {
  date: string;
  slots: UseQueryResult<{ slots: Slot[] }>;
  picked?: Slot;
  select: (id: string) => void;
}) {
  return (
    <>
      {!date ? (
        <EmptyState>Choose a date to see availability.</EmptyState>
      ) : (
        <QueryState
          query={slots}
          empty={
            !slots.data?.slots.length
              ? "No court hours on this date. Try the next day."
              : undefined
          }
        >
          <ul
            className="grid grid-cols-2 gap-2 sm:grid-cols-4"
            aria-label="Court slots"
            onKeyDown={(event) => {
              if (
                !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(
                  event.key,
                )
              )
                return;
              const buttons = Array.from(
                event.currentTarget.querySelectorAll("button:not(:disabled)"),
              );
              const index = buttons.indexOf(
                document.activeElement as HTMLButtonElement,
              );
              const delta =
                event.key === "ArrowRight"
                  ? 1
                  : event.key === "ArrowLeft"
                    ? -1
                    : event.key === "ArrowUp"
                      ? -2
                      : 2;
              (
                buttons[index + delta] as HTMLButtonElement | undefined
              )?.focus();
              event.preventDefault();
            }}
          >
            {slots.data?.slots.map((slot) => (
              <li key={slot.startsAt}>
                <SlotCell
                  slot={slot}
                  selected={picked?.startsAt === slot.startsAt}
                  onClick={() => select(slot.startsAt)}
                />
              </li>
            ))}
          </ul>
        </QueryState>
      )}
    </>
  );
}
export function Selection({
  picked,
  selected,
  id,
}: {
  picked?: Slot;
  selected: string;
  id?: string;
}) {
  return (
    <aside className="panel stack self-start sticky bottom-16 z-10 lg:top-24 lg:bottom-auto">
      <strong>Your selection</strong>
      {picked && id ? (
        <>
          <p>
            {formatDay(picked.startsAt)} · {formatTime(picked.startsAt)}–
            {formatTime(picked.endsAt)}
          </p>
          <p>{money(picked.pricePaise)}</p>
          <Link
            className="button primary"
            to={
              "/checkout?" +
              new URLSearchParams({
                resourceId: id,
                startsAt: picked.startsAt,
                endsAt: picked.endsAt,
              })
            }
          >
            Book this slot
          </Link>
        </>
      ) : (
        <p className="muted" aria-live="polite">
          {selected
            ? "That slot is no longer available. Choose another time."
            : "Choose an available time to continue."}
        </p>
      )}
    </aside>
  );
}
