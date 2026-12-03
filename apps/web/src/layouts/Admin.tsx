/** Render a permission-filtered top bar and protect the staff layout. */
import { Link, Outlet } from "react-router-dom";
import type { Permission } from "@letsplay/shared";
import { AdminTopBar } from "../components/ui/navigation";
import { EmptyState, QueryState } from "../components/ui/core";
import { usePermissions } from "../hooks/useSession";
const menu: { path: string; label: string; permission: Permission }[] = [
  { path: "/admin", label: "Overview", permission: "admin:overview" },
  {
    path: "/admin/bookings",
    label: "Bookings",
    permission: "booking:view:own",
  },
  { path: "/admin/venues", label: "Venues", permission: "venue:manage:any" },
  {
    path: "/admin/tournaments",
    label: "Tournaments",
    permission: "tournament:manage:own",
  },
  {
    path: "/admin/applications",
    label: "Applications",
    permission: "organizer:review",
  },
  { path: "/admin/users", label: "Users", permission: "user:moderate" },
  {
    path: "/admin/content",
    label: "Content",
    permission: "announcement:manage:any",
  },
  { path: "/admin/audit", label: "Audit log", permission: "audit:view" },
];
export function Component() {
  const access = usePermissions();
  const links = menu.filter((link) => access.data?.includes(link.permission));
  return (
    <>
      <AdminTopBar links={links} />
      <main className="shell page">
        <QueryState query={access}>
          {!links.length ? (
            <section className="stack">
              <h1 className="headline">Admin console</h1>
              <EmptyState>
                Sign in with an organizer or staff account.{" "}
                <Link className="button" to="/account">
                  Sign in
                </Link>
              </EmptyState>
            </section>
          ) : (
            <Outlet context={access.data} />
          )}
        </QueryState>
      </main>
    </>
  );
}
