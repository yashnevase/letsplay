/** Cache account access for the current browser session. */
import { useQuery } from "@tanstack/react-query";
import type { Permission } from "@letsplay/shared";
import { apiGet, ApiError } from "../lib/api";
export function usePermissions() {
  return useQuery({
    queryKey: ["permissions"],
    retry: false,
    queryFn: async ({ signal }) => {
      try {
        return (
          await apiGet<{ permissions: Permission[] }>(
            "/api/v1/me/permissions",
            signal,
          )
        ).permissions;
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return [];
        throw error;
      }
    },
  });
}
