/** List the signed-in player’s bookings. */
import { useInfiniteQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Badge, Button, Card, QueryState } from "../../components/ui/core";
import { apiGetPage } from "../../lib/api";
import { formatDay, formatTime, money } from "../../lib/format";
import type { Ticket } from "../../routes/Ticket";
export function History() {
  const rows = useInfiniteQuery({
    queryKey: ["history"],
    initialPageParam: "",
    queryFn: ({ signal, pageParam }) =>
      apiGetPage<Ticket[]>(
        "/api/v1/bookings/mine" + (pageParam ? "?cursor=" + pageParam : ""),
        signal,
      ),
    getNextPageParam: (page) => page.meta?.nextCursor,
  });
  const bookings = rows.data?.pages.flatMap((page) => page.data) ?? [];
  return (
    <section className="stack">
      <h2 className="subhead">Bookings & tickets</h2>
      <QueryState
        query={rows}
        empty={
          !bookings.length ? (
            <Link to="/explore">You have no bookings yet. Explore venues.</Link>
          ) : undefined
        }
      >
        <div className="card-grid">
          {bookings.map((row) => (
            <Card key={row.id}>
              <Badge>{row.status}</Badge>
              <h3 className="text-xl font-bold">{row.resource.venue.name}</h3>
              <p>
                {row.resource.name} · {formatDay(row.startsAt)} ·{" "}
                {formatTime(row.startsAt)}
              </p>
              <p>{money(row.amountPaise)}</p>
              {row.status === "held" ? (
                <Link className="button" to={"/checkout/" + row.id}>
                  Continue checkout
                </Link>
              ) : (
                <Link className="button" to={"/tickets/" + row.code}>
                  View booking
                </Link>
              )}
            </Card>
          ))}
        </div>
        {rows.hasNextPage && (
          <Button
            disabled={rows.isFetchingNextPage}
            onClick={() => void rows.fetchNextPage()}
          >
            Load more bookings
          </Button>
        )}
      </QueryState>
    </section>
  );
}
