/** Load tournament-specific notices separately from event data. */
import { useQuery } from "@tanstack/react-query";
import { apiGet } from "../../lib/api";
import { Card, QueryState } from "../../components/ui/core";
export function Notices({
  id,
  scope = "tournament",
}: {
  id: string;
  scope?: "venue" | "tournament";
}) {
  const notices = useQuery({
    queryKey: ["scoped-notices", scope, id],
    queryFn: ({ signal }) =>
      apiGet<{ id: string; title: string; body: string }[]>(
        "/api/v1/announcements?scope=" + scope + "&targetId=" + id,
        signal,
      ),
  });
  return (
    <>
      <h2 className="subhead capitalize">{scope} announcements</h2>
      <QueryState
        query={notices}
        empty={!notices.data?.length ? "No updates yet." : undefined}
      >
        {notices.data?.map((notice) => (
          <Card key={notice.id}>
            <strong>{notice.title}</strong>
            <p>{notice.body}</p>
          </Card>
        ))}
      </QueryState>
    </>
  );
}
