/** Render paginated venue cards with stable public route links. */
import type {
  UseInfiniteQueryResult,
  InfiniteData,
} from "@tanstack/react-query";
import type { ApiEnvelope } from "@letsplay/shared";
import type { Venue } from "../../routes/Catalog";
import { EmptyState, Skeleton, Toast } from "../../components/ui/core";
export function VenueResults({
  results,
  date,
}: {
  results: UseInfiniteQueryResult<
    InfiniteData<Extract<ApiEnvelope<Venue[]>, { success: true }>>
  >;
  date: string;
}) {
  const venues = results.data?.pages.flatMap((page) => page.data) ?? [];
  return (
    <>
      {results.isPending && <Skeleton />}
      {results.isError && (
        <Toast>
          <button className="button" onClick={() => void results.refetch()}>
            Could not load venues. Try again
          </button>
        </Toast>
      )}
      {results.isSuccess && !venues.length && (
        <EmptyState>No matches. Try another city, sport, or search.</EmptyState>
      )}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {venues.map((venue) => (
          <li key={venue.id}>
            <a
              href={
                `/venues/${venue.city.slug}/${venue.slug}` +
                (date ? "?date=" + encodeURIComponent(date) : "")
              }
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
                <p>
                  {venue.address} · {venue.resourceCount} courts
                </p>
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
