import { Applications } from "../features/admin/Applications";
/** Select only permitted dashboard and staff pages within the admin shell. */
import { useQuery } from "@tanstack/react-query";
import type { Permission } from "@letsplay/shared";
import { Link, useOutletContext, useParams } from "react-router-dom";
import { Card, EmptyState, QueryState, StatCard } from "../components/ui/core";
import { apiGet } from "../lib/api";
import { money } from "../lib/format";
import { Audit, Users, Venues, VenueBookings } from "../features/admin/Tables";
import { Content } from "../features/admin/Content";
import { TournamentAdmin } from "../features/admin/TournamentAdmin";
type Summary = {
  users: number;
  venues: number;
  tournaments: number;
  bookings: number;
  organizerApplications: number;
  testRevenuePaise: number;
};
function Overview({ staff }: { staff: boolean }) {
  const summary = useQuery({
    queryKey: ["admin", "summary"],
    enabled: staff,
    queryFn: ({ signal }) => apiGet<Summary>("/api/v1/admin/overview", signal),
  });
  if (!staff)
    return (
      <Card>
        <h2 className="subhead">Organizer workspace</h2>
        <p className="muted">Manage your events and published fixtures.</p>
        <Link className="button primary w-fit" to="/admin/tournaments">
          Manage tournaments
        </Link>
      </Card>
    );
  return (
    <QueryState query={summary}>
      {summary.data && (
        <>
          <div className="card-grid">
            <StatCard
              label="Confirmed bookings"
              value={summary.data.bookings}
            />
            <StatCard
              label="Captured test revenue"
              value={money(summary.data.testRevenuePaise)}
            />
            <StatCard
              label="Active tournaments"
              value={summary.data.tournaments}
            />
            <StatCard label="Approved venues" value={summary.data.venues} />
            <StatCard label="Player accounts" value={summary.data.users} />
            <StatCard
              label="Organizer applications pending"
              value={summary.data.organizerApplications}
            />
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link to="/admin/applications" className="button primary">
              Review applications
            </Link>
            <Link to="/admin/venues" className="button">
              Manage venues
            </Link>
            <Link to="/admin/audit" className="button">
              View audit log
            </Link>
          </div>
        </>
      )}
    </QueryState>
  );
}
const areas = {
  bookings: {
    title: "Venue bookings",
    permission: "booking:view:own",
    screen: VenueBookings,
  },
  venues: {
    title: "Venue approvals",
    permission: "venue:manage:any",
    screen: Venues,
  },
  tournaments: {
    title: "Manage tournaments",
    permission: "tournament:manage:own",
    screen: TournamentAdmin,
  },
  applications: {
    title: "Organizer applications",
    permission: "organizer:review",
    screen: Applications,
  },
  users: {
    title: "Users and roles",
    permission: "user:moderate",
    screen: Users,
  },
  content: {
    title: "Content",
    permission: "announcement:manage:any",
    screen: Content,
  },
  audit: { title: "Audit log", permission: "audit:view", screen: Audit },
} satisfies Record<
  string,
  {
    title: string;
    permission: Permission;
    screen: (props: { permissions: Permission[] }) => JSX.Element;
  }
>;
export function Component() {
  const { section } = useParams();
  const permissions = useOutletContext<Permission[]>();
  const area =
    section && Object.hasOwn(areas, section)
      ? areas[section as keyof typeof areas]
      : undefined;
  const Screen = area?.screen;
  return (
    <div className="stack">
      <h1 className="headline">{area?.title ?? "Admin console"}</h1>
      {area && Screen ? (
        permissions.includes(area.permission) ? (
          <Screen permissions={permissions} />
        ) : (
          <EmptyState>
            This page is restricted. <Link to="/admin">Back to overview</Link>
          </EmptyState>
        )
      ) : section ? (
        <EmptyState>Unknown admin page.</EmptyState>
      ) : (
        <Overview staff={permissions.includes("admin:overview")} />
      )}
    </div>
  );
}
