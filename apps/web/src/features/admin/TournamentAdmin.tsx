import { CreateTournament } from "./CreateTournament";
import { ScheduleBoard } from "./ScheduleBoard";
/** Keep schedule drafts separate from publication so a failed write is recoverable. */
import { useState } from "react";
import { Badge, Button, Toast } from "../../components/ui/core";
import { BottomSheet } from "../../components/ui/overlays";
import { StaffRows } from "./Tables";
import { useAdminMutation } from "./useAdmin";
type Tournament = {
  id: string;
  name: string;
  status: string;
  registeredCount: number;
};
export function TournamentAdmin() {
  const [selected, setSelected] = useState<Tournament>();
  const [create, setCreate] = useState(false);
  const mutate = useAdminMutation();
  return (
    <>
      <Button className="primary w-fit" onClick={() => setCreate(true)}>
        New tournament
      </Button>
      <StaffRows<Tournament>
        path="/manage/tournaments"
        columns={["Tournament", "Status", "Teams", "Actions"]}
        cells={(row) => [
          row.name,
          <Badge>{row.status.replaceAll("_", " ")}</Badge>,
          row.registeredCount,
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setSelected(row)}>Schedule</Button>
            {row.status === "draft" && (
              <Button
                disabled={mutate.isPending}
                onClick={() =>
                  mutate.mutate({
                    path:
                      "/manage/tournaments/" + row.id + "/open-registration",
                    method: "POST",
                    body: {},
                  })
                }
              >
                Open registration
              </Button>
            )}
          </div>,
        ]}
      />
      {mutate.isError && <Toast>{mutate.error.message}</Toast>}
      <BottomSheet
        open={!!selected}
        title="Schedule board"
        onClose={() => setSelected(undefined)}
      >
        {selected && <ScheduleBoard key={selected.id} selected={selected} />}
      </BottomSheet>
      <BottomSheet
        open={create}
        title="New tournament"
        onClose={() => setCreate(false)}
      >
        {create && <CreateTournament finish={() => setCreate(false)} />}
      </BottomSheet>
    </>
  );
}
