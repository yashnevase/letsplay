/** Let guests filter venues and follow stable, server-rendered URLs. */
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { useState } from "react";
import { apiGet, apiGetPage } from "../lib/api";

interface Option {
  id: string;
  slug: string;
  name: string;
}
interface Venue {
  id: string;
  slug: string;
  name: string;
  address: string;
  coverUrl: string;
  city: Option;
  resourceCount: number;
}

export function Component() {
  const params = useParams();
  const [city, setCity] = useState(params.citySlug ?? "");
  const [sport, setSport] = useState(params.sportSlug ?? "");
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const cities = useQuery({
    queryKey: ["cities"],
    queryFn: ({ signal }) =>
      apiGet<Option[]>("/api/v1/cities?limit=50", signal),
  });
  const sports = useQuery({
    queryKey: ["sports"],
    queryFn: ({ signal }) =>
      apiGet<Option[]>("/api/v1/sports?limit=50", signal),
  });
  const results = useVenues(city, sport, search);
  return (
    <main className="mx-auto max-w-5xl p-6">
      <a className="underline" href="/">
        LetsPlay
      </a>
      <h1 className="mt-5 text-3xl font-semibold">Explore venues</h1>
      <form
        className="my-6 flex flex-wrap gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          setSearch(q.trim());
        }}
      >
        <label>
          City
          <select
            className="block min-h-11 rounded border bg-white px-2"
            value={city}
            onChange={(event) => setCity(event.target.value)}
          >
            <option value="">All cities</option>
            {cities.data?.map((item) => (
              <option key={item.id} value={item.slug}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Sport
          <select
            className="block min-h-11 rounded border bg-white px-2"
            value={sport}
            onChange={(event) => setSport(event.target.value)}
          >
            <option value="">All sports</option>
            {sports.data?.map((item) => (
              <option key={item.id} value={item.slug}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Venue or area
          <input
            className="block min-h-11 rounded border px-2"
            value={q}
            maxLength={100}
            onChange={(event) => setQ(event.target.value)}
          />
        </label>
        <button className="min-h-11 self-end rounded bg-[var(--accent)] px-4 text-white">
          Search
        </button>
      </form>
      {(cities.isError || sports.isError) && (
        <p role="status">Some filters are unavailable.</p>
      )}
      <VenueResults results={results} />
    </main>
  );
}

function useVenues(city: string, sport: string, search: string) {
  return useInfiniteQuery({
    queryKey: ["venues", city, sport, search],
    initialPageParam: "",
    queryFn: ({ pageParam, signal }) => {
      const query = new URLSearchParams();
      if (city) query.set("city", city);
      if (sport) query.set("sport", sport);
      if (search) query.set("q", search);
      if (pageParam) query.set("cursor", pageParam);
      return apiGetPage<Venue[]>("/api/v1/venues?" + query, signal);
    },
    getNextPageParam: (page) => page.meta?.nextCursor,
  });
}

function VenueResults({ results }: { results: ReturnType<typeof useVenues> }) {
  const venues = results.data?.pages.flatMap((page) => page.data) ?? [];
  return (
    <>
      {results.isPending && <p role="status">Loading venues…</p>}
      {results.isError && (
        <button
          className="min-h-11 underline"
          onClick={() => void results.refetch()}
        >
          Could not load venues. Try again
        </button>
      )}
      {results.isSuccess && !venues.length && (
        <p>No matches. Try another city, sport, or search.</p>
      )}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {venues.map((venue) => (
          <li key={venue.id}>
            <a
              href={`/venues/${venue.city.slug}/${venue.slug}`}
              className="block overflow-hidden rounded-xl border bg-white"
            >
              <img
                className="aspect-video w-full object-cover"
                src={venue.coverUrl}
                alt=""
                width="960"
                height="540"
                loading="lazy"
              />
              <div className="p-4">
                <h2 className="font-semibold">{venue.name}</h2>
                <p>{venue.address}</p>
                <p>{venue.resourceCount} courts</p>
              </div>
            </a>
          </li>
        ))}
      </ul>
      {results.hasNextPage && (
        <button
          className="mt-4 min-h-11 underline"
          disabled={results.isFetchingNextPage}
          onClick={() => void results.fetchNextPage()}
        >
          {results.isFetchingNextPage ? "Loading…" : "Load more venues"}
        </button>
      )}
    </>
  );
}
