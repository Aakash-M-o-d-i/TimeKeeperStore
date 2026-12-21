import { test, expect } from "@playwright/test";
const button = (p, name) => p.getByRole("button", { name, exact: true });
const click = (p, name) => button(p, name).click();
test.beforeEach(async ({ page }) => {
  await page.route("https://api.github.com/**", (r) => r.abort());
  await page.route("https://raw.githubusercontent.com/**", (r) => r.abort());
  await page.goto("/#Explore");
});
test("browse, save and collect", async ({ page }) => {
  await click(page, "Save Obsidian");
  await page.reload();
  await click(page, "Library");
  await expect(page.locator(".card")).toHaveCount(1);
  await click(page, "Read Obsidian");
  await click(page, "Collect");
  await page.getByPlaceholder("Collection name").fill("Writing");
  await click(page, "Create");
  await click(page, "Library");
  await click(page, "Collections");
  await page.getByText("Writing").click();
  await expect(page.locator(".card strong")).toHaveText("Obsidian");
  await click(page, "Read Obsidian");
  await click(page, "@obsidianmd");
  await expect(page.locator(".card strong")).toHaveText("Obsidian");
  await page.goBack();
  await expect(page.locator(".details h2").first()).toHaveText("Obsidian");
});
test("browse releases, request an APK and show history", async ({ page }) => {
  await page.route(
    "https://api.github.com/repos/localsend/localsend/releases**",
    (r) =>
      r.fulfill({
        json: ["v2", "v1"].map((tag_name) => ({
          tag_name,
          published_at: "2026-01-01",
          assets: [{ name: "test.apk" }, { name: "test.exe" }],
          html_url: "https://github.com/localsend/localsend",
          body: "**New features**",
        })),
      }),
  );
  await page.route("https://github.com/**", (r) => r.fulfill({ status: 204 }));
  await click(page, "Read LocalSend");
  await expect(page.getByText("From GitHub")).toBeVisible();
  await click(page, "Download v2");
  await page.getByLabel("Release", { exact: true }).selectOption("1");
  await page.locator(".picker select[aria-label=Platform]").selectOption("A");
  await expect(page.locator(".files a")).toHaveCount(1);
  const link =
    "https://github.com/localsend/localsend/releases/download/v1/test.apk";
  await expect(page.locator(".files a")).toHaveAttribute("href", link);
  await page.locator(".files a").click();
  await click(page, "Release notes");
  await expect(page.locator(".markdown strong")).toHaveText("New features");
  await click(page, "Library");
  await click(page, "Downloads");
  await expect(page.locator("a.file")).toHaveAttribute("href", link);
});
test("catalog filters and search with GitHub fallback", async ({ page }) => {
  await click(page, "Android");
  await click(page, "Privacy");
  await expect(page.locator(".card strong")).toHaveText("Proton VPN");
  await click(page, "Search");
  await page.getByRole("searchbox").fill("immich");
  await expect(page.locator(".card strong")).toHaveText("Immich");
  await click(page, "Read Immich");
  await expect(page.getByText(/Bundled release/)).toBeVisible();
  await page.locator(".release").click();
  await expect(page.locator(".files a").first()).toHaveAttribute(
    "href",
    /github.com\/immich-app\/immich\/releases\/download\/.*apk$/,
  );
});
test("offline launch and theme retention", async ({ page, context }) => {
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await click(page, "Profile");
  await click(page, "Classic");
  await click(page, "Nord");
  await click(page, "Cobalt");
  await click(page, "Explore");
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("html")).toHaveClass("Classic Nord Cobalt");
  await expect(page.locator("h1")).toHaveText("Time Keeper Store");
  await expect(page.locator(".card")).toHaveCount(25);
  await click(page, "Read LocalSend");
  await expect(page.locator(".release")).toBeEnabled();
});
test("phone navigation and native host controls", async ({ browser }) => {
  const page = await browser.newPage({
    viewport: { width: 375, height: 812 },
    userAgent: "TimeKeeperAndroid",
  });
  await page.route("https://raw.githubusercontent.com/**", (r) => r.abort());
  await page.goto("/#Explore");
  await click(page, "Top Charts");
  await click(page, "Popular");
  await expect(page.locator(".card")).toHaveCount(25);
  await page.evaluate(() => window.storeBack());
  await expect(page.locator("h1")).toHaveText("Time Keeper Store");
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
  await click(page, "Search");
  await page.getByRole("searchbox").fill("example");
  await click(page, "Save example");
  await click(page, "Library");
  await page.locator(".cardBody").click();
  await expect(page.getByText(/Check releases on GitHub/)).toBeVisible();
  await expect(page.locator("a.source")).toHaveAttribute(
    "href",
    "https://github.com/test/example/releases",
  );
});
test("load chart feed, hide an app and restore it", async ({ page }) => {
  await page.route("**/cached-data/trending/**", (r) =>
    r.fulfill({
      json: {
        repositories: [
          {
            name: "Sampler",
            fullName: "example/Sampler",
            description: "Test project",
            hasInstallersLinux: true,
            trendingScore: 42,
            owner: {},
          },
        ],
      },
    }),
  );
  await click(page, "Top Charts");
  await expect(page.locator(".card strong")).toHaveText(["Sampler"]);
  await click(page, "Actions for Sampler");
  await click(page, "Hide repository");
  await expect(page.getByText("Sampler")).toHaveCount(0);
  await click(page, "Library");
  await click(page, "Hidden");
  await click(page, "Show example/Sampler");
  await click(page, "Top Charts");
  await expect(page.locator(".card strong")).toHaveText(["Sampler"]);
});
test("check latest versions only for requested downloads", async ({ page }) => {
  await page.route("**/repos/localsend/localsend/releases/latest", (r) =>
    r.fulfill({ json: { tag_name: "v2.0" } }),
  );
  await page.evaluate(() =>
    localStorage.setItem(
      "downloads",
      JSON.stringify([
        {
          repo: "localsend/localsend",
          name: "installer.apk",
          app: "LocalSend",
          tag: "v1.0",
          url: "https://github.com/localsend/localsend",
        },
      ]),
    ),
  );
  await page.reload();
  await click(page, "Library");
  await click(page, "Updates");
  await page.getByText(/Check 1 repositor/).click();
  await expect(page.getByText(/Latest: v2.0/)).toBeVisible();
});
