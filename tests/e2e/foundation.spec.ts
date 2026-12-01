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

test("submits an email verification link through the browser CSRF flow", async ({
  page,
}) => {
  const token = "a".repeat(43) + "." + "b".repeat(43);
  await page.goto("/verify-email#token=" + token);
  await expect(page).toHaveURL("/verify-email");
  await page.getByLabel("New password").fill("Browser-Test-Password12");
  const response = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/api/v1/auth/verify-email" &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Verify your email" }).click();
  expect((await response).status()).toBe(400);
  await expect(page.getByRole("alert")).toContainText(
    "This link could not be used",
  );
});
