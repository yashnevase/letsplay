/** Display advisory availability in the venue's local time, with no sign-in requirement. */
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { useState } from "react";
import { apiGet } from "../lib/api";

const zone = "Asia/Kolkata";
const time = new Intl.DateTimeFormat("en-IN", {
  timeZone: zone,
  hour: "numeric",
  minute: "2-digit",
});
const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
});
interface Resource {
  id: string;
  name: string;
  venue: { name: string };
  sport: { name: string };
}
interface Grid {
  slots: {
    startsAt: string;
    endsAt: string;
    pricePaise: number;
    status: string;
    secondsLeft?: number;
  }[];
}

export function Component() {
  const { citySlug, venueSlug, resourceSlug } = useParams();
  const parent = `/venues/${citySlug}/${venueSlug}`;
  const path = parent + "/" + resourceSlug;
  const [date, setDate] = useState(() =>
    new Date().toLocaleDateString("sv-SE", { timeZone: zone }),
  );
  const resource = useQuery({
    queryKey: ["resource", path],
    queryFn: ({ signal }) => apiGet<Resource>("/api/v1" + path, signal),
    retry: false,
  });
  const id = resource.data?.id;
  const grid = useQuery({
    queryKey: ["slots", id, date],
    enabled: Boolean(id && date),
    refetchInterval: 3000,
    staleTime: 3000,
    queryFn: ({ signal }) =>
      apiGet<Grid>(
        `/api/v1/resources/${id}/slots?date=${encodeURIComponent(date)}`,
        signal,
      ),
  });
  return (
    <main className="mx-auto max-w-3xl p-6">
      <a className="underline" href={parent}>
        {resource.data?.venue.name ?? "Back to venue"}
      </a>
      {resource.isPending && <p role="status">Loading court…</p>}
      {resource.isError && (
        <button
          className="min-h-11 underline"
          onClick={() => void resource.refetch()}
        >
          Court unavailable. Try again
        </button>
      )}
      {resource.data && (
        <>
          <h1 className="mt-5 text-3xl font-semibold">{resource.data.name}</h1>
          <p>{resource.data.sport.name}</p>
          <label className="my-4 block">
            Date (India time)
            <input
              className="block min-h-11 rounded border bg-white px-2"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </label>
          <SlotResults date={date} grid={grid} resourceId={resource.data.id} />
        </>
      )}
    </main>
  );
}

function SlotResults({
  date,
  grid,
  resourceId,
}: {
  date: string;
  resourceId: string;
  grid: UseQueryResult<Grid>;
}) {
  return (
    <>
      {!date && <p>Choose a date to see availability.</p>}
      {date && grid.isPending && <p role="status">Loading slots…</p>}
      {grid.isError && (
        <button
          className="min-h-11 underline"
          onClick={() => void grid.refetch()}
        >
          Slots unavailable. Try again
        </button>
      )}
      {grid.data?.slots.length === 0 && <p>No slots on this date.</p>}
      <ul className="grid gap-2 sm:grid-cols-2">
        {grid.data?.slots.map((slot) => (
          <li key={slot.startsAt} className="rounded border bg-white p-3">
            <p className="font-semibold">
              {time.formatRange(new Date(slot.startsAt), new Date(slot.endsAt))}
            </p>
            <p>
              {money.format(slot.pricePaise / 100)} ·{" "}
              <span className="capitalize">{slot.status}</span>
              {slot.secondsLeft === undefined ? "" : ` (${slot.secondsLeft}s)`}
            </p>
            {slot.status === "available" && (
              <a
                className="inline-flex min-h-11 items-center underline"
                href={
                  "/checkout?" +
                  new URLSearchParams({
                    resourceId,
                    startsAt: slot.startsAt,
                    endsAt: slot.endsAt,
                  })
                }
              >
                Book this slot
              </a>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
