/** Capture the requested screen order against a dedicated seeded demo database. */
import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
const directory = "docs/evidence/screens";
const court = "/venues/bengaluru/indiranagar-sports-hub/court-1";
const venue = "/venues/bengaluru/indiranagar-sports-hub";
const cup = "/tournaments/bengaluru-five-a-side-cup";
const secret = "LetsPlayDemo!2026";
const sizes = [
  { width: 390, height: 844, name: "mobile", days: 4 },
  { width: 1440, height: 1000, name: "desktop", days: 5 },
] as const;
test.describe.configure({ mode: "serial" });
test.skip(
  process.env.CAPTURE_SCREENS !== "true",
  "Enable when using a dedicated seeded screenshot database.",
);
async function signIn(page: Page, username: string) {
  await page.goto("/account");
  await page.getByLabel("Email").fill(username + "@letsplay.test");
  await page.getByLabel("Password").fill(secret);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
}
async function openCup(page: Page) {
  await signIn(page, "meera");
  const response = await page.request.get("/api/v1/manage/tournaments");
  const result = (await response.json()) as {
    data: { id: string; slug: string; status: string }[];
  };
  const event = result.data.find(
    (row) => row.slug === "bengaluru-five-a-side-cup",
  );
  if (!event) throw new Error("Seeded tournament missing");
  if (event.status === "draft") {
    const csrf = (await (
      await page.request.get("/api/v1/auth/csrf")
    ).json()) as { data: { csrfToken: string } };
    const updated = await page.request.post(
      "/api/v1/manage/tournaments/" + event.id + "/open-registration",
      {
        data: {},
        headers: {
          Origin: new URL(page.url()).origin,
          "X-CSRF-Token": csrf.data.csrfToken,
        },
      },
    );
    expect(updated.ok()).toBe(true);
  }
  await page.context().clearCookies();
}
for (const size of sizes)
  test("capture " + size.name + " web screens", async ({ page }) => {
    test.setTimeout(100_000);
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    mkdirSync(directory, { recursive: true });
    const capture = async (name: string) => {
      await expect(page.getByRole("status", { name: "Loading" })).toHaveCount(
        0,
      );
      await page.evaluate(async () => {
        await document.fonts.ready;
      });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        name + " overflows the viewport",
      ).toBeLessThanOrEqual(size.width);
      await page.screenshot({
        path: directory + "/" + name + "-" + size.name + ".png",
        fullPage: true,
        animations: "disabled",
      });
    };
    const visit = async (path: string, heading: string, name: string) => {
      const response = await page.goto(path);
      expect(response?.ok()).toBe(true);
      await expect(
        page.getByRole("heading", { name: heading, exact: true }),
      ).toBeVisible();
      await capture(name);
    };
    await openCup(page);
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "Trending venues" }),
    ).toBeVisible();
    await capture("01-home");
    await visit("/explore", "Explore venues", "02-explore");
    await visit(venue, "Indiranagar Sports Hub", "03-venue");
    const date = new Date(Date.now() + size.days * 86_400_000)
      .toISOString()
      .slice(0, 10);
    await page.goto(court + "?date=" + date);
    await page.locator('button[data-status="available"]').first().click();
    await capture("04-slots");
    await page.getByRole("link", { name: "Book this slot" }).click();
    await page
      .getByRole("button", { name: "Continue to test payment" })
      .click();
    await expect(
      page.getByRole("dialog", { name: "Continue checkout" }),
    ).toBeVisible();
    await capture("05a-checkout-sign-in");
    await page.getByLabel("Email").fill("aarav@letsplay.test");
    await page.getByLabel("Password").fill(secret);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page
      .getByRole("button", { name: "Continue to test payment" })
      .click();
    await expect(
      page.getByRole("button", { name: "Simulate success" }),
    ).toBeVisible();
    await capture("05-checkout");
    await page.getByRole("button", { name: "Simulate success" }).click();
    await page.getByRole("link", { name: "View ticket" }).click();
    await expect(
      page.getByRole("img", { name: "Booking reference QR code" }),
    ).toBeVisible();
    await capture("06-ticket");
    await visit("/tournaments", "Tournaments", "07-tournaments");
    await visit(cup, "Bengaluru Five-a-Side Cup", "08-tournament");
    await visit("/find-players", "Find players", "09-find-players");
    await visit("/players/aarav", "Aarav", "10-player");
    await visit("/announcements", "Announcements", "11-announcements");
    await page.goto("/account");
    await expect(
      page.getByRole("heading", { name: "Bookings & tickets" }),
    ).toBeVisible();
    await capture("12-account");
    await page.context().clearCookies();
    await page.goto("/account");
    await expect(page.getByLabel("Email")).toBeVisible();
    await capture("12b-account-sign-in");
    await signIn(page, "super");
    await page.goto("/admin");
    await expect(
      page.getByText("Confirmed bookings", { exact: true }),
    ).toBeVisible();
    await capture("13-admin-overview");
    await visit("/admin/venues", "Venue approvals", "14-admin-venues");
    await visit("/admin/bookings", "Venue bookings", "14b-admin-bookings");
    await visit(
      "/admin/tournaments",
      "Manage tournaments",
      "15-admin-tournaments",
    );
    await visit(
      "/admin/applications",
      "Organizer applications",
      "16-admin-applications",
    );
    await visit("/admin/users", "Users and roles", "17-admin-users");
    await visit("/admin/content", "Content", "18-admin-content");
    await visit("/admin/audit", "Audit log", "19-admin-audit");
    await page.context().clearCookies();
    await signIn(page, "isha");
    await page.goto("/organizer/apply");
    await expect(
      page.getByRole("heading", { name: "Campus Sports Club" }),
    ).toBeVisible();
    await capture("20-organizer-apply");
  });
