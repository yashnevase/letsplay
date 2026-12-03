/** Display earned achievements and public profile data. */
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import {
  Avatar,
  Card,
  Chip,
  EmptyState,
  QueryState,
  StatCard,
} from "../components/ui/core";
import { apiGet } from "../lib/api";
import { useSeo } from "../hooks/useSeo";
type Profile = {
  name: string;
  username: string;
  avatarUrl: string | null;
  bio: string | null;
  city: { name: string } | null;
  stats: { gamesBooked: number; tournamentsPlayed: number };
  achievements: {
    id: string;
    kind: string;
    tournament: { name: string; slug: string };
  }[];
};
export function Component() {
  const { username } = useParams();
  const profile = useQuery({
    queryKey: ["player", username],
    queryFn: ({ signal }) =>
      apiGet<Profile>(
        "/api/v1/players/" + encodeURIComponent(username ?? ""),
        signal,
      ),
    retry: false,
  });
  useSeo(
    profile.data?.name ?? "Player",
    "Public player profile and earned sports achievements.",
  );
  const row = profile.data;
  return (
    <main className="shell page stack max-w-3xl">
      <QueryState query={profile}>
        {row && (
          <>
            <Card>
              <Avatar name={row.name} src={row.avatarUrl} />
              <h1 className="headline">{row.name}</h1>
              <p className="muted">
                @{row.username}
                {row.city ? " · " + row.city.name : ""}
              </p>
              {row.bio && <p>{row.bio}</p>}
            </Card>
            <div className="grid grid-cols-2 gap-4">
              <StatCard label="Games booked" value={row.stats.gamesBooked} />
              <StatCard
                label="Tournaments played"
                value={row.stats.tournamentsPlayed}
              />
            </div>
            <h2 className="subhead">Achievements</h2>
            {row.achievements.length ? (
              <div className="card-grid">
                {row.achievements.map((item) => (
                  <Card key={item.id}>
                    <Chip>{item.kind.replaceAll("_", " ")}</Chip>
                    <Link
                      className="underline"
                      to={"/tournaments/" + item.tournament.slug}
                    >
                      {item.tournament.name}
                    </Link>
                  </Card>
                ))}
              </div>
            ) : (
              <EmptyState>No achievements yet.</EmptyState>
            )}
          </>
        )}
      </QueryState>
    </main>
  );
}
