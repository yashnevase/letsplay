/** Exercise the real host board with real registration and publication calls. */
import { randomUUID } from "node:crypto";
import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";
import { prisma } from "../../apps/server/src/lib/prisma";

const origin = "http://127.0.0.1:43173";
const demoPassword = "LetsPlayDemo!2026";
type Match = { id: string; resourceId: string; start: number; end: number };
type Draft = { schedule: Match[]; moved?: { matchId: string }[] };
function shortDate(days: number) {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}
async function signIn(page: Page) {
  await page.goto("/account");
  await page.getByLabel("Email").fill("meera@letsplay.test");
  await page.getByLabel("Password").fill(demoPassword);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
}
async function csrf(request: APIRequestContext) {
  const response = await request.get("/api/v1/auth/csrf");
  expect(response.ok()).toBe(true);
  return {
    Origin: origin,
    "X-CSRF-Token": (await response.json()).data.csrfToken as string,
  };
}
async function registerTeams(request: APIRequestContext, id: string) {
  const login = await request.post("/api/v1/auth/login", {
    headers: await csrf(request),
    data: { email: "dev@letsplay.test", password: demoPassword },
  });
  expect(login.ok()).toBe(true);
  const headers = await csrf(request);
  for (let index = 1; index <= 16; index++) {
    const response = await request.post(
      "/api/v1/tournaments/" + id + "/register",
      { headers, data: { teamName: "Journey team " + index } },
    );
    expect(response.status()).toBe(201);
  }
}
async function removeTournament(id: string) {
  await prisma.$transaction(async (tx) => {
    const reservations = await tx.booking.findMany({
      where: { match: { tournamentId: id } },
      select: { id: true },
    });
    const bookingIds = reservations.map((booking) => booking.id);
    await tx.auditLog.deleteMany({ where: { entityId: id } });
    await tx.bookingSlot.deleteMany({
      where: { bookingId: { in: bookingIds } },
    });
    await tx.match.updateMany({
      where: { tournamentId: id },
      data: {
        bookingId: null,
        homeSourceMatchId: null,
        awaySourceMatchId: null,
      },
    });
    await tx.booking.deleteMany({ where: { id: { in: bookingIds } } });
    await tx.match.deleteMany({ where: { tournamentId: id } });
    await tx.registration.deleteMany({ where: { tournamentId: id } });
    await tx.tournament.delete({ where: { id } });
  });
}
function scheduleResponse(page: Page, operation: string) {
  return page.waitForResponse(
    (response) =>
      response.url().endsWith("/schedule/" + operation) &&
      response.request().method() === "POST",
  );
}
test("host creates an event, schedules 16 teams, repairs a court closure and republishes", async ({
  page,
  browser,
}) => {
  test.setTimeout(65_000);
  await signIn(page);
  await page.goto("/admin/tournaments");
  await page.getByRole("button", { name: "New tournament" }).click();
  const form = page.getByRole("dialog", { name: "New tournament" });
  const name = "QA cup " + randomUUID().slice(0, 8);
  await form.getByLabel("Name", { exact: true }).fill(name);
  await form.getByLabel("Sport").selectOption({ label: "Football" });
  await form.getByLabel("Starts on").fill(shortDate(21));
  await form.getByLabel("Ends on").fill(shortDate(27));
  await form.getByLabel("Maximum teams").fill("16");
  const created = page.waitForResponse(
    (response) =>
      response.url().endsWith("/manage/tournaments") &&
      response.request().method() === "POST",
  );
  await form.getByRole("button", { name: "Create draft" }).click();
  const response = await created;
  expect(response.status()).toBe(201);
  const { id, slug } = (await response.json()).data as {
    id: string;
    slug: string;
  };
  try {
    const event = () => page.getByRole("row").filter({ hasText: name });
    await event().getByRole("button", { name: "Open registration" }).click();
    await expect(event()).toContainText("registration open");
    const entrant = await browser.newContext({ baseURL: origin });
    try {
      await registerTeams(entrant.request, id);
    } finally {
      await entrant.close();
    }
    await page.reload();
    await expect(event()).toContainText("16");
    await event().getByRole("button", { name: "Schedule" }).click();
    const board = page.getByRole("dialog", { name: "Schedule board" });
    const generating = scheduleResponse(page, "generate");
    await board.getByRole("button", { name: "Generate draft" }).click();
    const generated = await generating;
    expect(generated.ok()).toBe(true);
    expect(((await generated.json()).data as Draft).schedule).toHaveLength(120);
    const publishing = scheduleResponse(page, "publish");
    await board.getByRole("button", { name: "Publish schedule" }).click();
    const published = await publishing;
    expect(published.ok()).toBe(true);
    const initial = (await published.json()).data as Draft;
    const blocked = [...initial.schedule].sort((a, b) => a.start - b.start)[0]!;
    await board.getByRole("button", { name: "Repair", exact: true }).click();
    await board.getByLabel("Court ID").fill(blocked.resourceId);
    await board
      .getByLabel("Closure starts (India time)")
      .fill(shortDate(21) + "T00:00");
    await board
      .getByLabel("Closure ends (India time)")
      .fill(shortDate(28) + "T00:00");
    const repairing = scheduleResponse(page, "repair");
    await board.getByRole("button", { name: "Preview repair" }).click();
    const repaired = await repairing;
    expect(repaired.ok()).toBe(true);
    const draft = (await repaired.json()).data as Draft;
    expect(draft.moved?.map((move) => move.matchId)).toContain(blocked.id);
    expect(
      draft.schedule.every((match) => match.resourceId !== blocked.resourceId),
    ).toBe(true);
    await expect(board.getByText("0 hard violations")).toBeVisible();
    const before = (
      await (await page.request.get("/api/v1/tournaments/" + slug)).json()
    ).data.matches as { id: string; resourceId: string; startsAt: string }[];
    expect(before.find((match) => match.id === blocked.id)).toMatchObject({
      resourceId: blocked.resourceId,
      startsAt: new Date(blocked.start).toISOString(),
    });
    const replacing = scheduleResponse(page, "publish");
    await board.getByRole("button", { name: "Publish schedule" }).click();
    const replaced = await replacing;
    expect(replaced.ok()).toBe(true);
    const after = (
      await (await page.request.get("/api/v1/tournaments/" + slug)).json()
    ).data.matches as { id: string; resourceId: string; startsAt: string }[];
    expect(after).toHaveLength(120);
    const revised = draft.schedule.find((match) => match.id === blocked.id)!;
    expect(after.find((match) => match.id === blocked.id)).toMatchObject({
      resourceId: revised.resourceId,
      startsAt: new Date(revised.start).toISOString(),
    });
  } finally {
    await removeTournament(id);
  }
});
