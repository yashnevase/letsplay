/** Surface public events with capacity and price before asking the player to register. */
import { useInfiniteQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  Badge,
  Button,
  Card,
  ProgressBar,
  QueryState,
} from "../components/ui/core";
import { useSeo } from "../hooks/useSeo";
import { apiGetPage } from "../lib/api";
import { formatDay, money } from "../lib/format";
import type { Tournament } from "../features/tournaments/types";
export function Component() {
  useSeo("Tournaments", "Browse and join upcoming sports tournaments.");
  const event = useInfiniteQuery({
    queryKey: ["tournaments"],
    initialPageParam: "",
    queryFn: ({ signal, pageParam }) =>
      apiGetPage<Tournament[]>(
        "/api/v1/tournaments" + (pageParam ? "?cursor=" + pageParam : ""),
        signal,
      ),
    getNextPageParam: (page) => page.meta?.nextCursor,
  });
  const rows = event.data?.pages.flatMap((page) => page.data) ?? [];
  return (
    <main className="shell page stack">
      <h1 className="headline">Tournaments</h1>
      <p className="muted">Find an event and bring your team.</p>
      <QueryState
        query={event}
        empty={
          !rows.length ? (
            <>
              <span>No tournaments yet. </span>
              <Link className="button" to="/organizer/apply">
                Host the first one
              </Link>
            </>
          ) : undefined
        }
      >
        <div className="card-grid">
          {rows.map((row) => (
            <Link to={"/tournaments/" + row.slug} key={row.id}>
              <Card>
                <img
                  className="cover"
                  src={row.coverUrl || "/images/home-court.jpg"}
                  alt=""
                  width={480}
                  height={270}
                  loading="lazy"
                />
                <div>
                  <Badge>{row.status.replaceAll("_", " ")}</Badge>
                </div>
                <h2 className="subhead">{row.name}</h2>
                <p className="muted">
                  {row.sport.name} · {formatDay(row.startsOn)} ·{" "}
                  {row.entryFeePaise ? money(row.entryFeePaise) : "Free"}
                </p>
                <ProgressBar
                  value={row.registeredCount}
                  max={row.maxTeamsCount}
                />
                <p>
                  {row.registeredCount}/{row.maxTeamsCount} teams
                </p>
              </Card>
            </Link>
          ))}
        </div>
        {event.hasNextPage && (
          <Button
            disabled={event.isFetchingNextPage}
            onClick={() => void event.fetchNextPage()}
          >
            Load more tournaments
          </Button>
        )}
      </QueryState>
    </main>
  );
}
