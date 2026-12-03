/** Validate and post game details in the local venue timezone. */
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button, QueryState, Toast } from "../../components/ui/core";
import { apiGet, apiPost } from "../../lib/api";
import { GameError } from "./GameError";
type Option = { id: string; name: string };
export function GameForm({ finish }: { finish: () => void }) {
  const refs = useQuery({
    queryKey: ["game-options"],
    queryFn: async ({ signal }) => {
      const [cities, sports] = await Promise.all([
        apiGet<Option[]>("/api/v1/cities", signal),
        apiGet<Option[]>("/api/v1/sports", signal),
      ]);
      return { cities, sports };
    },
  });
  const create = useMutation({
    mutationFn: (values: FormData) =>
      apiPost("/api/v1/lfg", {
        sportId: values.get("sport"),
        cityId: values.get("city"),
        startsAt: new Date(String(values.get("time")) + "+05:30").toISOString(),
        spotsTotalCount: Number(values.get("spots")),
        note: values.get("note"),
      }),
    onSuccess: finish,
  });
  return (
    <QueryState
      query={refs}
      empty={
        !refs.data?.sports.length || !refs.data?.cities.length
          ? "No cities or sports are available to select."
          : undefined
      }
    >
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          create.mutate(new FormData(event.currentTarget));
        }}
      >
        <label className="field">
          City
          <select name="city" required>
            {refs.data?.cities.map((option) => (
              <option value={option.id} key={option.id}>
                {option.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Sport
          <select name="sport" required>
            {refs.data?.sports.map((option) => (
              <option value={option.id} key={option.id}>
                {option.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Game time (India time)
          <input type="datetime-local" name="time" required />
        </label>
        <label className="field">
          Open spots
          <input
            type="number"
            name="spots"
            min={1}
            max={50}
            defaultValue={2}
            required
          />
        </label>
        <label className="field">
          Game details
          <textarea
            name="note"
            placeholder="Where to meet and what to bring"
            maxLength={180}
            required
          />
        </label>
        <Button disabled={create.isPending} className="primary">
          Post game
        </Button>
        {create.isError && (
          <Toast>
            <GameError error={create.error} />
          </Toast>
        )}
      </form>
    </QueryState>
  );
}
