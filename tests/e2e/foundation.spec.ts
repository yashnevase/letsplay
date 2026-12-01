/** Confirm that the browser can load the lazy SPA directly from Express. */
import { expect, test } from "@playwright/test";

test("serves the SPA and supports direct navigation to lazy routes", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "LetsPlay" })).toBeVisible();
  await page.goto("/admin");
  await expect(
    page.getByRole("heading", { name: "Admin console" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Back to LetsPlay" }).click();
  await expect(page).toHaveURL("/");
});
