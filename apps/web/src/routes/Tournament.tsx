import { Notices } from "../features/tournaments/Notices";
/** Show a public tournament schedule, registrations and scoped notices. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Button,
  Card,
  EmptyState,
  ProgressBar,
  QueryState,
  Toast,
} from "../components/ui/core";
import { TournamentBoard } from "../features/tournaments/Board";
import { apiGet, apiPost, ApiError } from "../lib/api";
import { formatDay, money } from "../lib/format";
import { useSeo } from "../hooks/useSeo";
import type { Detail } from "../features/tournaments/types";
import { useState } from "react";
function Entry({ event }: { event: Detail }) {
  const navigate = useNavigate(),
    client = useQueryClient();
  const [joined, setJoined] = useState(false);
  const submit = useMutation({
    mutationFn: (teamName: string) =>
      apiPost<{ id: string; status: string }>(
        "/api/v1/tournaments/" + event.id + "/register",
        { teamName },
      ),
    onSuccess: (row) => {
      if (row.status === "pending_payment")
        navigate("/checkout?registrationId=" + row.id);
      else {
        setJoined(true);
        void client.invalidateQueries({ queryKey: ["tournament", event.slug] });
      }
    },
  });
  if (event.status !== "registration_open")
    return <EmptyState>Registration is closed.</EmptyState>;
  if (joined) return <p role="status">Your team is confirmed.</p>;
  return (
    <form
      className="panel stack"
      onSubmit={(e) => {
        e.preventDefault();
        submit.mutate(String(new FormData(e.currentTarget).get("teamName")));
      }}
    >
      <label className="field">
        Team name
        <input name="teamName" required maxLength={80} />
      </label>
      <Button className="primary" disabled={submit.isPending}>
        Register team
      </Button>
      {submit.isError && (
        <Toast>
          {submit.error instanceof ApiError && submit.error.status === 401 ? (
            <Link to="/account">Sign in to register</Link>
          ) : (
            submit.error.message
          )}
        </Toast>
      )}
    </form>
  );
}
export function Component() {
  const { slug } = useParams();
  const tournament = useQuery({
    queryKey: ["tournament", slug],
    queryFn: ({ signal }) =>
      apiGet<Detail>(
        "/api/v1/tournaments/" + encodeURIComponent(slug ?? ""),
        signal,
      ),
    retry: false,
  });
  const event = tournament.data;
  useSeo(
    event?.name ?? "Tournament",
    event?.rules ?? "View teams, fixtures and tournament entry details.",
  );
  return (
    <main className="shell page stack">
      <Link className="button w-fit" to="/tournaments">
        ← Tournaments
      </Link>
      <QueryState query={tournament}>
        {event && (
          <>
            <section className="hero">
              <img
                src={event.coverUrl || "/images/home-court.jpg"}
                alt=""
                width={960}
                height={540}
              />
              <div className="stack">
                <p>
                  {event.sport.name} · {event.format.replaceAll("_", " ")}
                </p>
                <h1 className="headline">{event.name}</h1>
                <p>
                  {formatDay(event.startsOn)} ·{" "}
                  {event.entryFeePaise
                    ? money(event.entryFeePaise)
                    : "Free entry"}
                </p>
              </div>
            </section>
            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <h2 className="subhead">Registration</h2>
                <p>
                  {event.registeredCount}/{event.maxTeamsCount} places filled
                </p>
                <ProgressBar
                  value={event.registeredCount}
                  max={event.maxTeamsCount}
                />
                <p>{event.rules}</p>
              </Card>
              <Entry event={event} />
            </div>
            <TournamentBoard event={event} />
            <Notices id={event.id} />
          </>
        )}
      </QueryState>
    </main>
  );
}
