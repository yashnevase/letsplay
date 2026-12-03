/** Exercise a guest's booking through sign-in and signed test settlement. */
import { expect, test } from "@playwright/test";

test("confirms a selected slot through TEST MODE checkout", async ({
  page,
}) => {
  await page.goto("/venues/bengaluru/indiranagar-sports-hub/court-1");
  const date = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
  await page.getByLabel("Date (India time)").fill(date);
  await page.locator('button[data-status="available"]').first().click();
  await page.getByRole("link", { name: "Book this slot" }).first().click();
  await expect(page.getByText("TEST MODE — no real money")).toBeVisible();
  const go = page.getByRole("button", { name: "Continue to test payment" });
  await go.click();
  await page.getByLabel("Email").fill("aarav@letsplay.test");
  await page.getByLabel("Password").fill("LetsPlayDemo!2026");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await go.click();
  await expect(
    page.getByRole("heading", { name: "Test total", exact: false }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Simulate success" }).click();
  await expect(
    page.getByRole("heading", { name: "Booking confirmed" }),
  ).toBeVisible();
  await expect(page.getByText(/Confirmation code [A-Z0-9]+/)).toBeVisible();
});
