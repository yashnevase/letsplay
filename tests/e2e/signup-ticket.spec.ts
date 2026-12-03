/** Exercise account verification and ticket ownership in the same browser checkout. */
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { prisma } from "../../apps/server/src/lib/prisma";
import { renderMail } from "../../apps/server/src/lib/mailer/templates";

test("signs up from a chosen slot, verifies email, pays and opens the QR ticket", async ({
  page,
}) => {
  test.setTimeout(45_000);
  const email = randomUUID() + "@fixture.test";
  const password = "Browser-Verified-Player42";
  await page.goto("/venues/bengaluru/indiranagar-sports-hub/court-1");
  const date = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
  await page.getByLabel("Date (India time)").fill(date);
  await page.locator('button[data-status="available"]').first().click();
  await page.getByRole("link", { name: "Book this slot" }).click();
  await expect(page).toHaveURL(/\/checkout\?resourceId=/);
  const selection = page.url();
  await page.getByRole("button", { name: "Continue to test payment" }).click();
  await page.getByRole("button", { name: "Create an account instead" }).click();
  await page.getByLabel("Name", { exact: true }).fill("New browser player");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Send verification email" }).click();
  await expect(page.getByText(/check your email to verify/i)).toBeVisible();
  const mail = await prisma.emailOutbox.findFirstOrThrow({
    where: { to: email, template: "verify_email" },
    orderBy: { createdAt: "desc" },
  });
  const link = /https?:\/\/[^\s]+/.exec(
    renderMail(mail.template, mail.payload).text,
  )?.[0];
  expect(link).toBeTruthy();
  const verification = await page.context().newPage();
  try {
    await verification.goto(new URL(link!).pathname + new URL(link!).hash);
    await verification.getByLabel("New password").fill(password);
    const confirmed = verification.waitForResponse(
      (response) =>
        response.url().endsWith("/api/v1/auth/verify-email") &&
        response.request().method() === "POST",
    );
    await verification
      .getByRole("button", { name: "Verify your email" })
      .click();
    expect((await confirmed).ok()).toBe(true);
  } finally {
    await verification.close();
  }
  await expect(page).toHaveURL(selection);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByRole("button", { name: "Continue to test payment" }).click();
  await page.getByRole("button", { name: "Simulate success" }).click();
  await page.getByRole("link", { name: "View ticket" }).click();
  await expect(
    page.getByRole("heading", { name: "Your ticket" }),
  ).toBeVisible();
  await expect(
    page.getByRole("img", { name: "Booking reference QR code" }),
  ).toBeVisible();
  await expect(page.getByText(/Confirmation code [A-Z0-9]+/)).toBeVisible();
});
