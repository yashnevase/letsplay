/** Let guests filter venues and follow stable, server-rendered URLs. */
import { VenueResults } from "../features/catalog/VenueResults";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useParams, useSearchParams } from "react-router-dom";
import { useEffect, useState } from "react";
import { apiGet, apiGetPage } from "../lib/api";
import { FilterBar } from "../components/ui/core";
import { useSeo } from "../hooks/useSeo";
import { BottomSheet } from "../components/ui/overlays";
interface Option {
  id: string;
  slug: string;
  name: string;
}
export interface Venue {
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
  const [initial] = useSearchParams();
  useSeo("Explore venues", "Find sports venues and courts by city and sport.");
  const startCity = routeFilter(params.citySlug, initial, "city");
  const startSport = routeFilter(params.sportSlug, initial, "sport");
  const [city, setCity] = useState(startCity);
  const [sport, setSport] = useState(startSport);
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(false);
  useEffect(() => {
    setCity(startCity);
    setSport(startSport);
  }, [startCity, startSport]);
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
  const form = (
    <form
      className="stack"
      onSubmit={(event) => {
        event.preventDefault();
        setSearch(q.trim());
        setFilters(false);
      }}
    >
      <FilterBar>
        <label className="field">
          City
          <select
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
        <label className="field">
          Sport
          <select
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
        <label className="field">
          Venue or area
          <input
            value={q}
            maxLength={100}
            onChange={(event) => setQ(event.target.value)}
          />
        </label>
      </FilterBar>
      <button className="button primary w-fit">Search</button>
    </form>
  );
  return (
    <main className="shell page stack">
      <h1 className="headline">Explore venues</h1>
      <p className="muted">Find a court for your next game.</p>
      <div className="hidden sm:block">{form}</div>
      <button
        type="button"
        className="button primary w-fit sm:hidden"
        onClick={() => setFilters(true)}
      >
        Filters
      </button>
      <BottomSheet
        open={filters}
        title="Filter venues"
        onClose={() => setFilters(false)}
      >
        {filters && form}
      </BottomSheet>
      {(cities.isError || sports.isError) && (
        <p role="status">Some filters are unavailable.</p>
      )}
      <VenueResults results={results} date={initial.get("date") ?? ""} />
    </main>
  );
}
function routeFilter(
  param: string | undefined,
  query: URLSearchParams,
  key: string,
) {
  return param ?? query.get(key) ?? "";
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
