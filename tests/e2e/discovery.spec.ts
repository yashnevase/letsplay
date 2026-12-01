/** Verify that guests and crawlers use the same built catalog URLs. */
import { expect, test } from "@playwright/test";

test("browses a venue and reads its public slot grid", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Explore venues" }).click();
  await page.getByRole("link", { name: /Indiranagar Sports Hub/ }).click();
  await expect(page).toHaveTitle("Indiranagar Sports Hub | LetsPlay");
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    "content",
    "Indiranagar Sports Hub | LetsPlay",
  );
  await page.getByRole("link", { name: /Court 1/ }).click();
  await expect(page.getByRole("heading", { name: "Court 1" })).toBeVisible();
  await expect(page.getByRole("listitem").first()).toContainText(
    /available|booked|past|held/i,
  );
});

test("publishes a sitemap index and marks private routes noindex", async ({
  request,
}) => {
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.ok()).toBe(true);
  expect(await sitemap.text()).toContain("<sitemapindex");
  const venues = await request.get("/sitemaps/venues-1.xml");
  expect(await venues.text()).toContain(
    "/venues/bengaluru/indiranagar-sports-hub",
  );
  expect(await venues.text()).not.toContain("bandra-sports-centre");
  const robots = await request.get("/robots.txt");
  expect(await robots.text()).toContain("/sitemap.xml");
  for (const route of ["/admin", "/account", "/checkout"]) {
    const response = await request.get(route);
    expect(response.headers()["x-robots-tag"]).toContain("noindex");
    expect(await response.text()).toContain('name="robots"');
  }
});
