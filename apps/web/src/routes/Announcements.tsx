/** Present currently active global updates with pinned items first. */
import { useQuery } from "@tanstack/react-query";
import { Card, Chip, QueryState } from "../components/ui/core";
import { apiGet } from "../lib/api";
import { useSeo } from "../hooks/useSeo";
export function Component() {
  useSeo("Announcements", "Read updates from LetsPlay.");
  const notices = useQuery({
    queryKey: ["notices"],
    queryFn: ({ signal }) =>
      apiGet<{ id: string; title: string; body: string; isPinned: boolean }[]>(
        "/api/v1/announcements",
        signal,
      ),
  });
  return (
    <main className="shell page stack">
      <h1 className="headline">Announcements</h1>
      <QueryState
        query={notices}
        empty={!notices.data?.length ? "No active updates." : undefined}
      >
        {notices.data?.map((notice) => (
          <Card key={notice.id}>
            {notice.isPinned && <Chip>Pinned</Chip>}
            <h2 className="subhead">{notice.title}</h2>
            <p>{notice.body}</p>
          </Card>
        ))}
      </QueryState>
    </main>
  );
}
