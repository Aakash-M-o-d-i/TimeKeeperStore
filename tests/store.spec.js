import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("https://api.github.com/**", (r) => r.abort());
  await page.goto("/");
});
test("browse, bookmark and collect", async ({ page }) => {
  await page.getByLabel("Next app").click();
  await expect(page.locator("h1")).toHaveText("Obsidian");
  await page.locator(".hero .bookmark").click();
  await page.reload();
  await page.getByText("Saved apps").click();
  await expect(page.locator(".card")).toHaveCount(1);
  await page.locator(".cardBody").click();
  await page.getByText("Collect", { exact: true }).click();
  await page.getByPlaceholder("Collection name").fill("Writing");
  await page.getByText("Create", { exact: true }).click();
  await page.getByText("Collections", { exact: true }).click();
  await page.getByText("Writing").click();
  await expect(page.locator(".card strong")).toHaveText("Obsidian");
});
test("browse releases, request an APK and show history", async ({ page }) => {
  await page.route("https://api.github.com/repos/localsend/**", (r) =>
    r.fulfill({
      json: ["v2", "v1"].map((tag_name) => ({
        tag_name,
        published_at: "2026-01-01",
        assets: [{ name: "test.apk" }, { name: "test.exe" }],
        html_url: "https://github.com/localsend/localsend",
      })),
    }),
  );
  await page.route("https://github.com/**", (r) => r.fulfill({ status: 204 }));
  await page.getByText("View app").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("From GitHub")).toBeVisible();
  await dialog.getByLabel("Release", { exact: true }).selectOption("1");
  await dialog.getByLabel("Platform").selectOption("A");
  await expect(dialog.locator(".files a")).toHaveCount(1);
  const link =
    "https://github.com/localsend/localsend/releases/download/v1/test.apk";
  await expect(dialog.locator(".files a")).toHaveAttribute("href", link);
  await dialog.locator(".files a").click();
  await page.keyboard.press("Escape");
  await page.getByText("Downloads", { exact: true }).click();
  await expect(page.locator(".files a")).toHaveAttribute("href", link);
});
test("catalog filters and search with GitHub fallback", async ({ page }) => {
  await page.locator("header select").selectOption("A");
  await page.getByText("Categories", { exact: true }).click();
  await page.getByText("Security").click();
  await expect(page.locator(".card strong")).toHaveText("Proton VPN");
  await page.getByRole("searchbox").fill("immich");
  await expect(page.locator(".card strong")).toHaveText("Immich");
  await page.locator(".cardBody").click();
  await expect(page.getByText(/Bundled release/)).toBeVisible();
  await expect(page.locator(".files a").first()).toHaveAttribute(
    "href",
    /github.com\/immich-app\/immich\/releases\/download\/.*apk$/,
  );
});
test("offline launch from service worker", async ({ page, context }) => {
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("h1")).toHaveText("LocalSend");
  await expect(page.locator(".card").first()).toBeVisible();
});
test("phone navigation and native host controls", async ({ browser }) => {
  const page = await browser.newPage({
    viewport: { width: 375, height: 812 },
    userAgent: "TimeKeeperAndroid",
  });
  await page.goto("/");
  await expect(page.getByLabel("Install app")).toHaveCount(0);
  await page.getByLabel("Menu", { exact: true }).click();
  await page.getByText("Trending", { exact: true }).click();
  await expect(page.locator(".card")).toHaveCount(20);
  await page.evaluate(() => window.storeBack());
  await expect(page.locator("h1")).toHaveText("LocalSend");
  for (const width of [320, 390, 740, 1024, 1366]) {
    await page.setViewportSize({ width, height: 812 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  }
  await page.close();
});
test("find and save a GitHub project beyond the catalog", async ({ page }) => {
  await page.route("https://api.github.com/search/**", (r) =>
    r.fulfill({
      json: {
        items: [
          {
            name: "example",
            full_name: "test/example",
            stargazers_count: 72,
            owner: { avatar_url: "/missing.png" },
          },
        ],
      },
    }),
  );
  await page.getByRole("searchbox").fill("example");
  await page.getByLabel("Save example", { exact: true }).click();
  await page.getByText("Saved apps").click();
  await page.locator(".cardBody").click();
  await expect(page.getByText(/Check releases on GitHub/)).toBeVisible();
  await expect(page.locator("dialog .link").last()).toHaveAttribute(
    "href",
    "https://github.com/test/example/releases",
  );
});
