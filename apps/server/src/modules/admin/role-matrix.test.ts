/** Check HTTP role gates against explicit policy expectations, independent of permissionMap. */
import { expect, it } from "vitest";
import { prisma } from "../../lib/prisma";
import {
  api,
  createUser,
  login,
  origin,
  requiresDatabase,
  uniqueEmail,
} from "../auth/auth.test-support";

const missing = "00000000000000000000000000";
const banner = {
  title: "QA role fixture",
  imageUrl: "/images/demo-court.svg",
  linkUrl: "/",
  sortOrder: 1,
};
const quotas = {
  maxVenuesCount: 2,
  maxActiveTournamentsCount: 3,
  maxTeamsPerTournamentCount: 16,
};

type Probe = {
  method: "get" | "post" | "patch" | "delete";
  path: string;
  body?: object;
  staff: number;
  root?: number;
};

const probes: Probe[] = [
  { method: "get", path: "/overview", staff: 200 },
  { method: "get", path: "/users", staff: 200 },
  { method: "get", path: "/venues", staff: 200 },
  { method: "get", path: "/audit", staff: 200 },
  { method: "get", path: "/organizer-applications", staff: 200 },
  { method: "get", path: "/organizer-applications/" + missing, staff: 404 },
  {
    method: "patch",
    path: "/organizer-applications/" + missing,
    body: { decision: "rejected", note: "Fixture review" },
    staff: 404,
  },
  { method: "get", path: "/organizers/" + missing + "/limits", staff: 404 },
  {
    method: "patch",
    path: "/organizers/" + missing + "/limits",
    body: quotas,
    staff: 404,
  },
  { method: "get", path: "/venues/" + missing + "/status", staff: 404 },
  {
    method: "patch",
    path: "/venues/" + missing + "/status",
    body: { status: "suspended" },
    staff: 404,
  },
  {
    method: "patch",
    path: "/users/" + missing,
    body: { isDisabled: true },
    staff: 404,
  },
  { method: "get", path: "/announcements", staff: 200 },
  {
    method: "post",
    path: "/announcements",
    body: {
      title: "Fixture announcement",
      body: "No target exists",
      scope: "venue",
      targetId: missing,
      startsAt: "2099-02-01T00:00:00Z",
    },
    staff: 404,
  },
  {
    method: "patch",
    path: "/announcements/" + missing,
    body: { isPinned: true },
    staff: 404,
  },
  { method: "delete", path: "/announcements/" + missing, staff: 404 },
  { method: "get", path: "/banners", staff: 403, root: 200 },
  { method: "post", path: "/banners", body: banner, staff: 403, root: 201 },
  {
    method: "patch",
    path: "/banners/" + missing,
    body: { isActive: false },
    staff: 403,
    root: 404,
  },
  { method: "delete", path: "/banners/" + missing, staff: 403, root: 404 },
];

const roles = ["guest", "user", "organizer", "admin", "super_admin"] as const;
type Role = (typeof roles)[number];

function expected(role: Role, probe: Probe) {
  if (role === "guest") return 401;
  if (role === "admin") return probe.staff;
  if (role === "super_admin") return probe.root ?? probe.staff;
  return 403;
}

function requestProbe(
  client: ReturnType<typeof api>,
  probe: Probe,
  cookies: Record<string, string>,
  mode: "valid" | "malformed" | "no-csrf" = "valid",
) {
  const header = Object.entries(cookies)
    .map(([name, value]) => name + "=" + value)
    .join("; ");
  const call = client[probe.method]("/api/v1/admin" + probe.path);
  if (header) call.set("Cookie", header);
  if (probe.method === "get")
    return mode === "malformed" ? call.query({ unexpected: "field" }) : call;
  call.set("Origin", origin);
  if (mode !== "no-csrf") call.set("X-CSRF-Token", cookies.lp_csrf ?? "");
  return call.send(
    mode === "malformed" ? { unexpected: true } : (probe.body ?? {}),
  );
}

async function checkStaffInput(
  client: ReturnType<typeof api>,
  cookies: Record<string, string>,
  probe: Probe,
) {
  await requestProbe(client, probe, cookies, "malformed").expect(400);
  if (probe.method !== "get") {
    const result = await requestProbe(client, probe, cookies, "no-csrf").expect(
      403,
    );
    expect(result.body.error.code).toBe("CSRF_INVALID");
  }
}

it.runIf(requiresDatabase).each(roles)(
  "enforces all 20 administrative HTTP gates for %s",
  async (role) => {
    const client = api();
    const user =
      role === "guest" ? undefined : await createUser(uniqueEmail(), role);
    let createdBanner: string | undefined;
    try {
      const cookies = user ? (await login(client, user.email)).cookies : {};
      for (const probe of probes) {
        const response = await requestProbe(client, probe, cookies);
        if (response.status === 201)
          createdBanner = response.body.data.id as string;
        const context =
          role + " " + probe.method.toUpperCase() + " " + probe.path;
        expect(response.status, context).toBe(expected(role, probe));
        expect(response.body.success, context).toBe(response.status < 400);
        if (role === "super_admin")
          await checkStaffInput(client, cookies, probe);
      }
    } finally {
      if (createdBanner)
        await prisma.banner.delete({ where: { id: createdBanner } });
      if (user) {
        await prisma.auditLog.deleteMany({ where: { actorId: user.id } });
        await prisma.refreshToken.deleteMany({ where: { userId: user.id } });
        await prisma.user.delete({ where: { id: user.id } });
      }
    }
  },
  25_000,
);
