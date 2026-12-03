/** Reproduce the checkout hold timer remaining visible after successful settlement. */
import { expect, test } from "@playwright/test";

test.skip(
  process.env.RUN_KNOWN_REGRESSIONS !== "true",
  "Known checkout issue tracked in docs/evidence/review-findings.md.",
);

test("a confirmed checkout no longer shows a hold countdown", async ({
  page,
}) => {
  await page.goto("/account");
  await page.getByLabel("Email").fill("aarav@letsplay.test");
  await page.getByLabel("Password").fill("LetsPlayDemo!2026");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  await page.goto("/venues/bengaluru/indiranagar-sports-hub/court-1");
  await page
    .getByLabel("Date (India time)")
    .fill(new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10));
  await page.locator('button[data-status="available"]').first().click();
  await page.getByRole("link", { name: "Book this slot" }).click();
  await page.getByRole("button", { name: "Continue to test payment" }).click();
  await expect(page.getByText(/Hold ends in/)).toBeVisible();
  await page.getByRole("button", { name: "Simulate success" }).click();
  await expect(
    page.getByRole("heading", { name: "Booking confirmed" }),
  ).toBeVisible();
  await expect(
    page.getByText(/Hold ends in|Your hold has expired/),
  ).toHaveCount(0, { timeout: 1500 });
});
