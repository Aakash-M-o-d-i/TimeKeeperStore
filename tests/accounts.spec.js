import { test, expect } from "@playwright/test";

test("landing, registration, persistent session and separate guest library", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Discover apps",
  );
  await page.getByLabel("Save LocalSend", { exact: true }).click();
  await page.getByRole("button", { name: "Register", exact: true }).click();
  await expect(
    page.getByText("Google sign-in is not configured yet."),
  ).toBeVisible();
  await page.getByPlaceholder("Your name").fill("Ada Test");
  await page.getByLabel("Email address").fill("ada@example.com");
  await page
    .getByPlaceholder("At least 10 characters")
    .fill("test-only-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Ada Test" })).toBeVisible();
  await page.reload();
  await expect(page.getByText("ada@example.com")).toBeVisible();
  await page.getByRole("button", { name: "Library", exact: true }).click();
  await expect(page.getByText(/Use the heart/)).toBeVisible();
  await page.getByRole("button", { name: "Profile", exact: true }).click();
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(
    page.getByLabel("Unsave LocalSend", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByLabel("Email address").fill("ADA@example.com");
  await page.getByPlaceholder("Your password").fill("test-only-password");
  await page
    .locator("form")
    .getByRole("button", { name: "Log in", exact: true })
    .click();
  await expect(page.getByText("ada@example.com")).toBeVisible();
});
test("phone landing navigation and English labels", async ({ page }) => {
  await page.route("https://raw.githubusercontent.com/**", (r) => r.abort());
  await page.setViewportSize({ width: 360, height: 760 });
  await page.goto("/");
  await page.getByLabel("Menu", { exact: true }).click();
  await page.getByText("Explore", { exact: true }).click();
  await expect(page.locator(".card")).toHaveCount(25);
  await expect(page.locator("body")).not.toContainText(
    /[\u3040-\u30ff\u3400-\u9fff]/,
  );
  await page.getByLabel("Time Keeper Store home").click();
  await expect(page.getByText("Explore apps", { exact: true })).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toEqual(360);
});
