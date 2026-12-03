/** Derive visible standings from completed fixtures. */
import { Card, EmptyState } from "../../components/ui/core";
import { DataTable } from "../../components/ui/collections";
import { formatDay, formatTime } from "../../lib/format";
import type { Detail } from "./types";
export function TournamentBoard({ event }: { event: Detail }) {
  const name = (id: string | null) =>
    event.registrations.find((team) => team.id === id)?.teamName ??
    "Winner to be decided";
  const played = event.matches.filter((match) => match.status === "completed");
  const standings = event.registrations
    .map((team) => {
      let points = 0,
        difference = 0;
      for (const match of played) {
        if (
          match.homeRegistrationId !== team.id &&
          match.awayRegistrationId !== team.id
        )
          continue;
        const home = match.homeRegistrationId === team.id;
        const scored = (home ? match.homeScore : match.awayScore) ?? 0;
        const allowed = (home ? match.awayScore : match.homeScore) ?? 0;
        points += scored > allowed ? 3 : scored === allowed ? 1 : 0;
        difference += scored - allowed;
      }
      return { id: team.id, name: team.teamName, points, difference };
    })
    .sort((a, b) => b.points - a.points || b.difference - a.difference);
  return (
    <>
      <h2 className="subhead">Teams</h2>
      {event.registrations.length ? (
        <div className="card-grid">
          {event.registrations.map((team) => (
            <Card key={team.id}>{team.teamName}</Card>
          ))}
        </div>
      ) : (
        <EmptyState>No confirmed teams yet.</EmptyState>
      )}
      <h2 className="subhead">Schedule</h2>
      <DataTable
        columns={["Round", "Fixture", "Court", "Time", "Score"]}
        rows={event.matches.map((match) => ({
          id: match.id,
          cells: [
            match.round,
            name(match.homeRegistrationId) +
              " vs " +
              name(match.awayRegistrationId),
            match.resource.name,
            formatDay(match.startsAt) + " · " + formatTime(match.startsAt),
            match.homeScore === null
              ? "Upcoming"
              : match.homeScore + "–" + match.awayScore,
          ],
        }))}
      />
      {event.format === "round_robin" && (
        <>
          <h2 className="subhead">Standings</h2>
          <DataTable
            columns={["Team", "Points", "Score difference"]}
            rows={standings.map((row) => ({
              id: row.id,
              cells: [row.name, row.points, row.difference],
            }))}
          />
        </>
      )}
    </>
  );
}
