/** Review applications from a bounded list and commit staff decisions. */
import { useState } from "react";
import { Badge, Button, Toast } from "../../components/ui/core";
import { BottomSheet } from "../../components/ui/overlays";
import { StaffRows } from "./Tables";
import { useAdminMutation } from "./useAdmin";
type Application = {
  id: string;
  userId: string;
  orgName: string;
  status: string;
  message: string;
};
export function Applications() {
  const [selected, setSelected] = useState<Application>();
  const [note, setNote] = useState("");
  const mutate = useAdminMutation();
  const decide = (decision: "approved" | "rejected") =>
    selected &&
    mutate.mutate(
      {
        path: "/admin/organizer-applications/" + selected.id,
        method: "PATCH",
        body: { decision, note },
      },
      { onSuccess: () => setSelected(undefined) },
    );
  return (
    <>
      <StaffRows<Application>
        path="/admin/organizer-applications"
        columns={["Organization", "Request", "Status", "Review"]}
        cells={(row) => [
          row.orgName,
          row.message,
          <Badge>{row.status}</Badge>,
          row.status === "pending" ? (
            <Button
              onClick={() => {
                mutate.reset();
                setSelected(row);
                setNote("");
              }}
            >
              Review
            </Button>
          ) : (
            <span>Reviewed</span>
          ),
        ]}
      />
      <BottomSheet
        open={!!selected}
        title="Review application"
        onClose={() => setSelected(undefined)}
      >
        <div className="stack">
          <strong>{selected?.orgName}</strong>
          <p>{selected?.message}</p>
          <label className="field">
            Review note
            <textarea
              value={note}
              maxLength={190}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          <div className="flex gap-2">
            <Button
              disabled={mutate.isPending}
              className="primary"
              onClick={() => decide("approved")}
            >
              Approve
            </Button>
            <Button
              disabled={mutate.isPending || !note.trim()}
              onClick={() => decide("rejected")}
            >
              Reject
            </Button>
          </div>
          {mutate.isError && <Toast>{mutate.error.message}</Toast>}
        </div>
      </BottomSheet>
    </>
  );
}
