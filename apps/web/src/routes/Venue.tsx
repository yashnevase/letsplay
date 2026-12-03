/** Show a venue's public details and entry points to active court calendars. */
import { useQuery } from "@tanstack/react-query";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { apiGet } from "../lib/api";
import { useSeo } from "../hooks/useSeo";
import { Notices } from "../features/tournaments/Notices";
import { Chip, EmptyState, QueryState } from "../components/ui/core";
type Venue = {
  id: string;
  name: string;
  address: string;
  description: string;
  coverUrl: string;
  amenities?: string[];
  ratingAvg?: number;
  resources: {
    id: string;
    slug: string;
    name: string;
    sport: { name: string };
  }[];
};
export function Component() {
  const { citySlug, venueSlug } = useParams();
  const [search] = useSearchParams();
  const path = "/venues/" + citySlug + "/" + venueSlug;
  const venue = useQuery({
    queryKey: ["venue", path],
    queryFn: ({ signal }) => apiGet<Venue>("/api/v1" + path, signal),
    retry: false,
  });
  const item = venue.data;
  useSeo(
    item?.name ?? "Venue",
    item?.description ?? "Explore the venue and its sports courts.",
  );
  return (
    <main className="shell page stack">
      <Link className="button w-fit" to="/explore">
        ← Explore venues
      </Link>
      <QueryState query={venue}>
        {item && (
          <>
            <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
              <div className="stack">
                <img
                  src={item.coverUrl}
                  alt=""
                  width={960}
                  height={540}
                  className="cover"
                />
                <h1 className="headline">{item.name}</h1>
                <p className="muted">
                  {item.address}
                  {!!item.ratingAvg && ` · ★ ${item.ratingAvg}`}
                </p>
                <p>{item.description}</p>
                <div className="flex flex-wrap gap-2">
                  {item.amenities?.map((amenity) => (
                    <Chip key={amenity}>{amenity}</Chip>
                  ))}
                </div>
              </div>
              <aside className="panel stack self-start lg:sticky lg:top-24">
                <h2 className="subhead">Courts</h2>
                {!item.resources.length ? (
                  <EmptyState>No active courts.</EmptyState>
                ) : (
                  item.resources.map((court) => (
                    <Link
                      className="button justify-between"
                      key={court.id}
                      to={
                        path +
                        "/" +
                        court.slug +
                        (search.size ? "?" + search : "")
                      }
                    >
                      <span>{court.name}</span>
                      <span className="chip">{court.sport.name}</span>
                    </Link>
                  ))
                )}
              </aside>
            </div>
            <Notices id={item.id} scope="venue" />
          </>
        )}
      </QueryState>
    </main>
  );
}
