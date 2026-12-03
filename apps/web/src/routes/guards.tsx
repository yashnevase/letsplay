/** Present controls only when the permission map grants access. */
import type { ReactNode } from "react";
import type { Permission } from "@letsplay/shared";
import { usePermissions } from "../hooks/useSession";
export function PermissionGate({
  permission,
  children,
}: {
  permission: Permission;
  children: ReactNode;
}) {
  const access = usePermissions();
  return access.data?.includes(permission) ? <>{children}</> : null;
}
