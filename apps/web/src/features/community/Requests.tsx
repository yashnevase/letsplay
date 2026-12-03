/** Let the host decide join requests without exposing them in public listings. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Badge, Button, QueryState, Toast } from "../../components/ui/core";
import { BottomSheet } from "../../components/ui/overlays";
import { apiGet, apiPost } from "../../lib/api";
import { usePermissions } from "../../hooks/useSession";

export function Requests({ id, author }: { id: string; author: string }) {
  const permissions = usePermissions();
  const account = useQuery({
    queryKey: ["game-author"],
    enabled: !!permissions.data?.length,
    queryFn: ({ signal }) => apiGet<{ username: string }>("/api/v1/me", signal),
  });
  const isOwner = account.data?.username === author;
  const [open, setOpen] = useState(false);
  const client = useQueryClient();
  const path = "/api/v1/lfg/" + id;
  const requests = useQuery({
    queryKey: ["requests", id],
    enabled: isOwner && open,
    queryFn: ({ signal }) =>
      apiGet<
        { id: string; userId: string; status: string; user: { name: string } }[]
      >(path + "/requests", signal),
  });
  const decision = useMutation({
    mutationFn: ({ userId, status }: { userId: string; status: string }) =>
      apiPost(path + "/requests/" + userId + "/decision", { decision: status }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["requests", id] });
    },
  });
  if (!isOwner) return null;
  return (
    <>
      <Button onClick={() => setOpen(true)}>Review join requests</Button>
      <BottomSheet
        open={open}
        title="Join requests"
        onClose={() => {
          setOpen(false);
          void client.invalidateQueries({ queryKey: ["games"] });
        }}
      >
        <QueryState
          query={requests}
          empty={!requests.data?.length ? "No requests yet." : undefined}
        >
          <ul className="stack">
            {requests.data?.map((row) => (
              <li className="panel stack" key={row.id}>
                <strong>{row.user.name}</strong>
                <Badge>{row.status}</Badge>
                {row.status === "pending" && (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      className="primary"
                      disabled={decision.isPending}
                      onClick={() =>
                        decision.mutate({
                          userId: row.userId,
                          status: "accepted",
                        })
                      }
                    >
                      Accept
                    </Button>
                    <Button
                      disabled={decision.isPending}
                      onClick={() =>
                        decision.mutate({
                          userId: row.userId,
                          status: "declined",
                        })
                      }
                    >
                      Decline
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </QueryState>
        {decision.isError && <Toast>{decision.error.message}</Toast>}
      </BottomSheet>
    </>
  );
}
