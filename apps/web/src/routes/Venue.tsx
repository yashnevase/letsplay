/** Render a public venue and link to the calendars of its active resources. */
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { apiGet } from "../lib/api";

type Venue = {
  name: string;
  address: string;
  description: string;
  coverUrl: string;
  resources: {
    id: string;
    slug: string;
    name: string;
    sport: { name: string };
  }[];
};

export function Component() {
  const { citySlug, venueSlug } = useParams();
  const path = `/venues/${citySlug}/${venueSlug}`;
  const venue = useQuery({
    queryKey: ["venue", path],
    queryFn: ({ signal }) => apiGet<Venue>("/api/v1" + path, signal),
    retry: false,
  });
  return (
    <main className="mx-auto max-w-3xl p-6">
      <a className="underline" href="/venues">
        Explore venues
      </a>
      {venue.isPending && <p role="status">Loading venue…</p>}
      {venue.isError && (
        <button
          className="min-h-11 underline"
          onClick={() => void venue.refetch()}
        >
          Venue unavailable. Try again
        </button>
      )}
      {venue.data && (
        <>
          <h1 className="mt-5 text-3xl font-semibold">{venue.data.name}</h1>
          <p className="mt-2">{venue.data.address}</p>
          <img
            src={venue.data.coverUrl}
            alt=""
            width="960"
            height="540"
            className="my-5 aspect-video rounded-xl object-cover"
          />
          <p>{venue.data.description}</p>
          <h2 className="mt-6 text-xl font-semibold">Courts</h2>
          {venue.data.resources.length === 0 && <p>No active courts.</p>}
          <ul className="my-3 space-y-2">
            {venue.data.resources.map((resource) => (
              <li key={resource.id}>
                <a
                  className="block rounded border bg-white p-3 underline"
                  href={path + "/" + resource.slug}
                >
                  {resource.name} · {resource.sport.name}
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
