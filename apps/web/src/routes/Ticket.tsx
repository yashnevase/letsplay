/** Show the buyer's confirmed reservation, calendar export and cancellation action. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import {
  Badge,
  Button,
  EmptyState,
  QueryState,
  Toast,
} from "../components/ui/core";
import { QrBlock } from "../components/ui/QrBlock";
import { apiGet, apiPost, ApiError } from "../lib/api";
import { formatDay, formatTime, money } from "../lib/format";
export type Ticket = {
  id: string;
  code: string;
  status: string;
  startsAt: string;
  endsAt: string;
  amountPaise: number;
  resource: {
    name: string;
    slug: string;
    venue: {
      name: string;
      address: string;
      slug: string;
      city: { slug: string };
    };
  };
};
function calendar(ticket: Ticket) {
  const stamp = (value: string) => value.replace(/[-:]|\.\d+/g, "");
  const escape = (value: string) =>
    value.replace(/[\\;,]/g, (match) => "\\" + match).replace(/[\r\n]+/g, " ");
  const body = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//LetsPlay//Ticket//EN",
    "BEGIN:VEVENT",
    "UID:" + ticket.code + "@letsplay",
    "DTSTAMP:" + stamp(new Date().toISOString()),
    "DTSTART:" + stamp(ticket.startsAt),
    "DTEND:" + stamp(ticket.endsAt),
    "SUMMARY:" +
      escape(ticket.resource.venue.name + " · " + ticket.resource.name),
    "LOCATION:" + escape(ticket.resource.venue.address),
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  const url = URL.createObjectURL(new Blob([body], { type: "text/calendar" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "letsplay.ics";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function Component() {
  const { code } = useParams();
  const client = useQueryClient();
  const ticket = useQuery({
    queryKey: ["ticket", code],
    queryFn: ({ signal }) =>
      apiGet<Ticket>(
        "/api/v1/bookings/" + encodeURIComponent(code ?? ""),
        signal,
      ),
    retry: false,
  });
  const cancel = useMutation({
    mutationFn: (id: string) =>
      apiPost("/api/v1/bookings/" + id + "/cancel", {}),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["ticket"] });
      void client.invalidateQueries({ queryKey: ["history"] });
    },
  });
  const row = ticket.data;
  return (
    <main className="shell page stack max-w-3xl">
      <h1 className="headline">Your ticket</h1>
      {ticket.error instanceof ApiError && ticket.error.status === 401 ? (
        <EmptyState>
          <Link className="button" to="/account">
            Sign in to view your booking
          </Link>
        </EmptyState>
      ) : (
        <QueryState query={ticket}>
          {row && (
            <article className="panel grid gap-6 sm:grid-cols-[1fr_auto]">
              <div className="stack">
                <Badge>{row.status}</Badge>
                <h2 className="subhead">{row.resource.venue.name}</h2>
                <p>
                  {row.resource.name} · {formatDay(row.startsAt)}
                </p>
                <p>
                  {formatTime(row.startsAt)}–{formatTime(row.endsAt)} ·{" "}
                  {money(row.amountPaise)}
                </p>
                <p className="muted">{row.resource.venue.address}</p>
                <p className="break-all font-mono">
                  Confirmation code {row.code}
                </p>
                {row.status === "confirmed" && (
                  <div className="flex flex-wrap gap-2">
                    <Button className="primary" onClick={() => calendar(row)}>
                      Add to calendar
                    </Button>
                    <Button
                      onClick={() => {
                        const message =
                          row.resource.venue.name +
                          " · " +
                          formatDay(row.startsAt) +
                          " · " +
                          formatTime(row.startsAt);
                        const url =
                          "https://wa.me/?text=" + encodeURIComponent(message);
                        window.open(url, "_blank", "noopener,noreferrer");
                      }}
                    >
                      Share game time
                    </Button>
                    <Button
                      disabled={cancel.isPending}
                      onClick={() => cancel.mutate(row.id)}
                    >
                      Cancel booking
                    </Button>
                  </div>
                )}
                <p className="muted text-sm">
                  Cancellation depends on the booking cutoff. Paid test bookings
                  receive a test refund.
                </p>
                {cancel.isError && <Toast>{cancel.error.message}</Toast>}
              </div>
              {row.status === "confirmed" && <QrBlock value={row.code} />}
            </article>
          )}
        </QueryState>
      )}
    </main>
  );
}
