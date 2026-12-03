/** Render staff tables as field-labelled cards on phones. */
import type { ReactNode } from "react";
import type { Permission } from "@letsplay/shared";
import { Badge, Button, QueryState, Toast } from "../../components/ui/core";
import { DataTable } from "../../components/ui/collections";
import { formatDay, formatTime, money } from "../../lib/format";
import type { Ticket } from "../../routes/Ticket";
export function VenueBookings() {
  return (
    <StaffRows<Ticket>
      path="/manage/bookings"
      columns={["Court", "Time", "Status", "Amount"]}
      cells={(row) => [
        row.resource.venue.name + " · " + row.resource.name,
        formatDay(row.startsAt) + " · " + formatTime(row.startsAt),
        <Badge>{row.status}</Badge>,
        money(row.amountPaise),
      ]}
    />
  );
}
import { useAdminMutation, useAdminRows } from "./useAdmin";
export function StaffRows<T extends { id: string }>({
  path,
  columns,
  cells,
}: {
  path: string;
  columns: string[];
  cells: (value: T) => ReactNode[];
}) {
  const query = useAdminRows<T>(path);
  const rows = query.data?.pages.flatMap((page) => page.data) ?? [];
  return (
    <QueryState query={query}>
      <DataTable
        columns={columns}
        rows={rows.map((row) => ({ id: row.id, cells: cells(row) }))}
      />
      {query.hasNextPage && (
        <Button
          className="mt-4"
          disabled={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          Load more
        </Button>
      )}
    </QueryState>
  );
}
type User = {
  id: string;
  name: string;
  email: string;
  role: string;
  disabledAt: string | null;
};
type Venue = {
  id: string;
  name: string;
  status: string;
  city: { name: string };
};
type AuditRow = {
  id: string;
  action: string;
  entityType: string;
  createdAt: string;
};
export function Venues() {
  const mutate = useAdminMutation();
  return (
    <>
      <StaffRows<Venue>
        path="/admin/venues"
        columns={["Venue", "City", "Status", "Action"]}
        cells={(row) => [
          row.name,
          row.city.name,
          <Badge>{row.status}</Badge>,
          <Button
            disabled={mutate.isPending}
            onClick={() =>
              mutate.mutate({
                path: "/admin/venues/" + row.id + "/status",
                method: "PATCH",
                body: {
                  status: row.status === "approved" ? "suspended" : "approved",
                },
              })
            }
          >
            {row.status === "approved" ? "Suspend" : "Approve"}
          </Button>,
        ]}
      />
      {mutate.isError && <Toast>{mutate.error.message}</Toast>}
    </>
  );
}
export function Users({ permissions }: { permissions: Permission[] }) {
  const mutate = useAdminMutation();
  return (
    <>
      <StaffRows<User>
        path="/admin/users"
        columns={["Name", "Email", "Role", "Access"]}
        cells={(row) => [
          row.name,
          row.email,
          permissions.includes("user:manage") && row.role !== "super_admin" ? (
            <select
              aria-label={"Role for " + row.name}
              defaultValue={row.role}
              disabled={mutate.isPending}
              onChange={(e) =>
                mutate.mutate({
                  path: "/admin/users/" + row.id,
                  method: "PATCH",
                  body: { role: e.target.value },
                })
              }
            >
              {["user", "organizer", "admin"].map((role) => (
                <option key={role}>{role}</option>
              ))}
            </select>
          ) : (
            <Badge>{row.role}</Badge>
          ),
          row.role !== "super_admin" &&
          (row.role !== "admin" || permissions.includes("user:manage")) ? (
            <Button
              disabled={mutate.isPending}
              onClick={() =>
                mutate.mutate({
                  path: "/admin/users/" + row.id,
                  method: "PATCH",
                  body: { isDisabled: !row.disabledAt },
                })
              }
            >
              {row.disabledAt ? "Enable" : "Disable"}
            </Button>
          ) : (
            <Badge>{row.disabledAt ? "Disabled" : "Active"}</Badge>
          ),
        ]}
      />
      {mutate.isError && <Toast>{mutate.error.message}</Toast>}
    </>
  );
}
export function Audit() {
  return (
    <StaffRows<AuditRow>
      path="/admin/audit"
      columns={["Action", "Record", "Time"]}
      cells={(row) => [
        row.action,
        row.entityType,
        formatDay(row.createdAt) + " · " + formatTime(row.createdAt),
      ]}
    />
  );
}
