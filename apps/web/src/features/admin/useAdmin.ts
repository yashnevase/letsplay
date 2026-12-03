/** Keep admin list and mutation state in TanStack Query. */
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { apiGetPage, apiPost, apiWrite } from "../../lib/api";
export function useAdminRows<T>(path: string) {
  return useInfiniteQuery({
    queryKey: ["admin", path],
    initialPageParam: "",
    queryFn: ({ signal, pageParam }) =>
      apiGetPage<T[]>(
        "/api/v1" + path + (pageParam ? "?cursor=" + pageParam : ""),
        signal,
      ),
    getNextPageParam: (page) => page.meta?.nextCursor,
  });
}
export function useAdminMutation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      path,
      method,
      body,
    }: {
      path: string;
      method: "POST" | "PATCH" | "DELETE";
      body?: object;
    }) =>
      method === "POST"
        ? apiPost("/api/v1" + path, body)
        : apiWrite("/api/v1" + path, method, body),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["admin"] });
      void client.invalidateQueries({ queryKey: ["home"] });
    },
  });
}
