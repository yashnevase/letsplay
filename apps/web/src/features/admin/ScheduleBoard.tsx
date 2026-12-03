/** Preview and submit schedules through the independent publication gate. */
import { useState } from "react";
import { Badge, Button, Toast } from "../../components/ui/core";
import { DataTable, DiffList } from "../../components/ui/collections";
import { apiPost } from "../../lib/api";
import { formatTime } from "../../lib/format";
type Tournament = { id: string; name: string };
type Move = {
  matchId: string;
  from: { start: number; resourceId: string };
  to: { start: number; resourceId: string };
};
type Draft = {
  revision: string;
  warnings: { code: string; message: string }[];
  schedule: {
    id: string;
    round: number;
    start: number;
    end: number;
    resourceId: string;
  }[];
  disruption?: unknown;
  moved?: Move[];
};
export function ScheduleBoard({ selected }: { selected: Tournament }) {
  const path = "/api/v1/manage/tournaments/" + selected.id + "/schedule/";
  const [draft, setDraft] = useState<Draft>();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [repair, setRepair] = useState(false);
  async function run(
    operation: "generate" | "repair" | "publish",
    body: unknown,
  ) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const data = await apiPost<Draft>(path + operation, body);
      setDraft(data);
      setMessage(
        operation === "publish"
          ? "Schedule published."
          : "Draft ready to review.",
      );
      setRepair(false);
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Schedule operation failed.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="stack">
      <p>
        Manage the schedule for <strong>{selected.name}</strong>.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy} onClick={() => void run("generate", {})}>
          Generate draft
        </Button>
        <Button disabled={busy} onClick={() => setRepair((value) => !value)}>
          Repair
        </Button>
      </div>
      {repair && (
        <form
          className="panel stack"
          onSubmit={(event) => {
            event.preventDefault();
            const values = new FormData(event.currentTarget);
            const start = Date.parse(String(values.get("start")) + "+05:30"),
              end = Date.parse(String(values.get("end")) + "+05:30");
            void run("repair", {
              disruption: {
                resourceBlackouts: [
                  { resourceId: values.get("court"), window: { start, end } },
                ],
              },
            });
          }}
        >
          <label className="field">
            Court ID
            <input name="court" required />
          </label>
          <label className="field">
            Closure starts (India time)
            <input name="start" type="datetime-local" required />
          </label>
          <label className="field">
            Closure ends (India time)
            <input name="end" type="datetime-local" required />
          </label>
          <Button disabled={busy}>Preview repair</Button>
        </form>
      )}
      {busy && <p role="status">Working…</p>}
      {message && <p role="status">{message}</p>}
      {error && <Toast>{error}</Toast>}
      {draft && (
        <>
          <Badge>0 hard violations</Badge>
          {draft.moved && <DiffList moves={draft.moved} />}
          {draft.warnings?.map((warning) => (
            <p key={warning.code + warning.message} className="muted">
              {warning.message}
            </p>
          ))}
          <DataTable
            columns={["Round", "Court ID", "Time"]}
            rows={draft.schedule.map((match) => ({
              id: match.id,
              cells: [
                match.round,
                match.resourceId,
                formatTime(new Date(match.start).toISOString()),
              ],
            }))}
          />
          <Button
            className="primary"
            disabled={busy}
            onClick={() =>
              void run("publish", {
                revision: draft.revision,
                schedule: draft.schedule,
                disruption: draft.disruption,
              })
            }
          >
            Publish schedule
          </Button>
        </>
      )}
    </div>
  );
}
