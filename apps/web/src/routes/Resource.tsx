import { Grid, Selection } from "../features/booking/Inventory";
/** Poll advisory inventory and keep selection separate from availability. */
import { useQuery } from "@tanstack/react-query";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useState } from "react";
import { apiGet } from "../lib/api";
import { localDate } from "../lib/format";
import { useSeo } from "../hooks/useSeo";
import { DateStrip, type Slot } from "../components/ui/booking";
import { Chip, QueryState } from "../components/ui/core";
type Resource = {
  id: string;
  name: string;
  venue: { name: string };
  sport: { name: string };
};
export function Component() {
  const { citySlug, venueSlug, resourceSlug } = useParams();
  const parent = "/venues/" + citySlug + "/" + venueSlug;
  const [search] = useSearchParams();
  const [date, setDate] = useState(() => search.get("date") ?? localDate());
  const [selected, setSelected] = useState("");
  const path = parent + "/" + resourceSlug;
  const court = useQuery({
    queryKey: ["resource", path],
    queryFn: ({ signal }) => apiGet<Resource>("/api/v1" + path, signal),
    retry: false,
  });
  const id = court.data?.id;
  const slots = useQuery({
    queryKey: ["slots", id, date],
    enabled: !!id && !!date,
    refetchInterval: 5000,
    queryFn: ({ signal }) =>
      apiGet<{ slots: Slot[] }>(
        `/api/v1/resources/${id}/slots?date=${date}`,
        signal,
      ),
  });
  const picked = slots.data?.slots.find(
    (slot) => slot.startsAt === selected && slot.status === "available",
  );
  useSeo(
    court.data?.name ?? "Court availability",
    "Check opening times, prices and bookable slots.",
  );
  function change(value: string) {
    setDate(value);
    setSelected("");
  }
  return (
    <main className="shell page stack">
      <Link className="button w-fit" to={parent}>
        ← {court.data?.venue.name ?? "Venue"}
      </Link>
      <QueryState query={court}>
        {court.data && (
          <>
            <div>
              <Chip>{court.data.sport.name}</Chip>
              <h1 className="headline mt-3">{court.data.name}</h1>
              <p className="muted">Choose a date and time to play.</p>
            </div>
            <DateStrip date={date} onChange={change} />
            <label className="field max-w-xs">
              Date (India time)
              <input
                type="date"
                value={date}
                onChange={(event) => change(event.target.value)}
              />
            </label>
            <div className="grid gap-5 lg:grid-cols-[3fr_1fr]">
              <Grid
                date={date}
                slots={slots}
                picked={picked}
                select={setSelected}
              />
              <Selection picked={picked} selected={selected} id={id} />
            </div>
          </>
        )}
      </QueryState>
    </main>
  );
}
