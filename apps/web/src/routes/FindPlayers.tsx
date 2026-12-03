import { GameForm } from "../features/community/GameForm";
import { GameError } from "../features/community/GameError";
import { Requests } from "../features/community/Requests";
/** Let guests discover games and signed-in players post or request a spot. */
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { useState } from "react";
import {
  Avatar,
  Button,
  Card,
  Chip,
  QueryState,
  Toast,
} from "../components/ui/core";
import { BottomSheet } from "../components/ui/overlays";
import { apiGet, apiGetPage, apiPost } from "../lib/api";
import { formatDay, formatTime } from "../lib/format";
import { useSeo } from "../hooks/useSeo";
type Option = { id: string; name: string };
type Game = {
  id: string;
  note: string;
  startsAt: string;
  spotsLeft: number;
  author: { name: string; username: string; avatarUrl: string | null };
};
function GameCard({ game, highlight }: { game: Game; highlight: boolean }) {
  const join = useMutation({
    mutationFn: () =>
      apiPost<{ status: string }>("/api/v1/lfg/" + game.id + "/request", {}),
  });
  return (
    <Card>
      <div className="flex items-center gap-3">
        <Avatar name={game.author.name} src={game.author.avatarUrl} />
        <Link className="font-semibold" to={"/players/" + game.author.username}>
          {game.author.name}
        </Link>
      </div>
      <div>
        <Chip>{game.spotsLeft} spots left</Chip>
        {highlight && <span className="sr-only">Selected game</span>}
      </div>
      <h2 className="subhead">{game.note}</h2>
      <p className="muted">
        {formatDay(game.startsAt)} · {formatTime(game.startsAt)}
      </p>
      {join.data ? (
        <p role="status">Request {join.data.status}</p>
      ) : (
        <Button
          className={highlight ? "primary" : ""}
          disabled={join.isPending}
          onClick={() => join.mutate()}
        >
          Ask to join
        </Button>
      )}
      {join.isError && (
        <Toast>
          <GameError error={join.error} />
        </Toast>
      )}
      <Requests id={game.id} author={game.author.username} />
    </Card>
  );
}
export function Component() {
  useSeo("Find players", "Browse open sports games and request a place.");
  const [params] = useSearchParams();
  const [open, setOpen] = useState(false);
  const [sport, setSport] = useState("");
  const client = useQueryClient();
  const options = useQuery({
    queryKey: ["game-sports"],
    queryFn: ({ signal }) => apiGet<Option[]>("/api/v1/sports", signal),
  });
  const games = useInfiniteQuery({
    queryKey: ["games", sport],
    initialPageParam: "",
    queryFn: ({ signal, pageParam }) =>
      apiGetPage<Game[]>(
        "/api/v1/lfg?" +
          new URLSearchParams({
            ...(sport ? { sport } : {}),
            ...(pageParam ? { cursor: pageParam } : {}),
          }),
        signal,
      ),
    getNextPageParam: (page) => page.meta?.nextCursor,
  });
  const rows = games.data?.pages.flatMap((page) => page.data) ?? [];
  return (
    <main className="shell page stack">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="headline">Find players</h1>
          <p className="muted">Join an open game or start one of your own.</p>
        </div>
        <Button className="primary" onClick={() => setOpen(true)}>
          Post a game
        </Button>
      </div>
      <label className="field max-w-xs">
        Sport
        <select
          value={sport}
          onChange={(event) => setSport(event.target.value)}
        >
          <option value="">All sports</option>
          {options.data?.map((option) => (
            <option value={option.id} key={option.id}>
              {option.name}
            </option>
          ))}
        </select>
      </label>
      <QueryState
        query={games}
        empty={
          !rows.length
            ? "No open games in this sport. Post the first one."
            : undefined
        }
      >
        <div className="card-grid">
          {rows.map((game) => (
            <GameCard
              key={game.id}
              game={game}
              highlight={params.get("game") === game.id}
            />
          ))}
        </div>
        {games.hasNextPage && (
          <Button
            disabled={games.isFetchingNextPage}
            onClick={() => void games.fetchNextPage()}
          >
            Load more games
          </Button>
        )}
      </QueryState>
      <BottomSheet
        open={open}
        onClose={() => setOpen(false)}
        title="Post a game"
      >
        {open && (
          <GameForm
            finish={() => {
              setOpen(false);
              void client.invalidateQueries({ queryKey: ["games"] });
            }}
          />
        )}
      </BottomSheet>
    </main>
  );
}
