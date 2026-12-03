/** Create a draft with values validated by the tournament API. */
import { useQuery } from "@tanstack/react-query";
import { Button, Toast } from "../../components/ui/core";
import { apiGet } from "../../lib/api";
import { useAdminMutation } from "./useAdmin";
export function CreateTournament({ finish }: { finish: () => void }) {
  const references = useQuery({
    queryKey: ["admin", "sports"],
    queryFn: ({ signal }) =>
      apiGet<{ id: string; name: string }[]>("/api/v1/sports", signal),
  });
  const submit = useAdminMutation();
  return (
    <form
      className="stack"
      onSubmit={(event) => {
        event.preventDefault();
        const values = new FormData(event.currentTarget);
        submit.mutate(
          {
            path: "/manage/tournaments",
            method: "POST",
            body: {
              name: values.get("name"),
              sportId: values.get("sport"),
              format: values.get("format"),
              startsOn: values.get("start"),
              endsOn: values.get("end"),
              entryFeePaise: Math.round(Number(values.get("fee")) * 100),
              maxTeamsCount: Number(values.get("capacity")),
              rules: values.get("rules"),
              matchMinutes: Number(values.get("duration")),
              restMinutes: Number(values.get("rest")),
            },
          },
          { onSuccess: finish },
        );
      }}
    >
      <label className="field">
        Name
        <input name="name" required maxLength={100} />
      </label>
      <label className="field">
        Sport
        <select name="sport" required>
          {references.data?.map((sport) => (
            <option key={sport.id} value={sport.id}>
              {sport.name}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        Format
        <select name="format">
          <option value="round_robin">Round robin</option>
          <option value="knockout">Knockout</option>
        </select>
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="field">
          Starts on
          <input name="start" type="date" required />
        </label>
        <label className="field">
          Ends on
          <input name="end" type="date" required />
        </label>
        <label className="field">
          Entry fee (₹)
          <input name="fee" type="number" min={0} defaultValue={0} />
        </label>
        <label className="field">
          Maximum teams
          <input
            name="capacity"
            type="number"
            min={2}
            max={64}
            defaultValue={8}
          />
        </label>
        <label className="field">
          Match minutes
          <input
            name="duration"
            type="number"
            min={30}
            max={240}
            defaultValue={60}
          />
        </label>
        <label className="field">
          Rest minutes
          <input name="rest" type="number" min={0} defaultValue={90} />
        </label>
      </div>
      <label className="field">
        Rules
        <textarea name="rules" maxLength={180} />
      </label>
      <Button
        className="primary"
        disabled={!references.data?.length || submit.isPending}
      >
        Create draft
      </Button>
      {references.isError && <Toast>Could not load sports.</Toast>}
      {submit.isError && <Toast>{submit.error.message}</Toast>}
    </form>
  );
}
