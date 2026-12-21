import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { once } from "node:events";
import { join } from "node:path";
import express from "express";
import { createAuth } from "../server/auth.mjs";

const click = (page, name) =>
  page.getByRole("button", { name, exact: typeof name === "string" }).click();
const listing = {
  name: "Leaf Notes",
  repo: "example/leaf",
  description: "An offline notebook.\nExport your notes to Markdown.",
  platforms: "A",
  category: "Tools",
};
const login = {
  email: "admin@example.com",
  name: "Editor",
  password: "test-only-login",
};
const api = async (page, path, body) => {
  const result = await page.request.fetch(
    new URL("/api/auth/" + path, page.url()).href,
    {
      method: body ? "POST" : "GET",
      headers: { "X-Time-Keeper": "web", origin: new URL(page.url()).origin },
      data: body,
    },
  );
  return { status: result.status(), ...(await result.json()) };
};
async function fill(page, name, repo) {
  await page.getByLabel("App name").fill(name);
  await page.getByLabel("GitHub repository").fill(repo);
  await page.getByLabel("Description").fill(listing.description);
  await page.getByRole("checkbox", { name: "Android" }).check();
}
test("publisher review, super admin access, publication, removal and restoration", async ({
  page,
  browser,
}, info) => {
  test.setTimeout(60000);
  const database = join(info.outputDir, "store.sqlite");
  const assign = (id) =>
    execFileSync(process.execPath, ["server/admin.mjs", id], {
      env: { ...process.env, AUTH_DB: database },
    });
  const app = express();
  app.use("/api/auth", createAuth({ database, clientId: "", origin: "" }));
  app.use(express.static("dist"));
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = "http://127.0.0.1:" + server.address().port + "/";
  const author = await browser.newPage({
    viewport: { width: 390, height: 844 },
  });
  try {
    for (const p of [page, author]) {
      await p.route("https://**", (route) => route.abort());
      await p.goto(base + "#Admin");
      await expect(p.getByText("Welcome back")).toBeVisible();
    }
    expect((await api(page, "portal/admin")).status).toBe(401);
    const { user } = await api(page, "register", login);
    assign(user.id);
    expect((await api(page, "session")).user).toBeNull();
    await page.getByLabel("Email address").fill(login.email);
    await page.locator("input[name=password]").fill(login.password);
    await page.locator("form .primary").click();
    await expect(
      page.getByText("No submissions are waiting for review."),
    ).toBeVisible();
    await api(author, "register", {
      ...login,
      name: "Publisher",
      email: "owner@example.com",
      isAdmin: true,
    });
    await author.reload();
    await expect(author.getByText("Super admin access required")).toBeVisible();
    for (const endpoint of [
      "admin",
      "admin/review",
      "admin/add",
      "admin/remove",
      "admin/restore",
    ]) {
      expect(
        (
          await api(
            author,
            "portal/" + endpoint,
            endpoint === "admin" ? undefined : listing,
          )
        ).status,
      ).toBe(403);
    }
    await author.locator("main").getByText("My submissions").click();
    await click(author, "Submit app");
    await fill(author, listing.name, "https://github.com/" + listing.repo);
    await click(author, "Send for review");
    await expect(author.getByText("Submitted for review.")).toBeVisible();
    expect(
      await author.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect(
      (await api(author, "portal/submit", { ...listing, repo: "EXAMPLE/Leaf" }))
        .status,
    ).toBe(409);
    expect(
      (await api(author, "portal/submit", { ...listing, repo: "../invalid" }))
        .status,
    ).toBe(400);
    const second = await api(author, "portal/submit", {
      ...listing,
      name: "Draft",
      repo: "owner/draft",
      status: "Published",
    });
    expect(second.items[0].status).toBe("Pending");
    expect((await api(author, "session")).policy.listings).toEqual([]);
    expect((await api(page, "portal/mine")).items).toEqual([]);
    await click(page, "Refresh listings");
    await expect(page.locator(".inspection")).toContainText(
      "owner@example.com",
    );
    await expect(page.locator(".inspection")).toContainText(
      "Export your notes",
    );
    await page.screenshot({ path: info.outputPath("admin.png") });
    await click(page, "Approve & publish");
    await expect(page.getByText("App published.")).toBeVisible();
    expect(
      (
        await api(page, "portal/admin/review", {
          decision: "approve",
          id: second.items[1].id,
        })
      ).status,
    ).toBe(409);
    const { policy } = await api(author, "session");
    expect(policy.listings).toHaveLength(1);
    expect(policy.listings[0]).toMatchObject(listing);
    expect(policy.listings[0]).not.toHaveProperty("authorEmail");
    await click(page, "Reject");
    await page
      .getByLabel("Reason for rejection")
      .fill("Please add release notes.");
    await click(page, "Confirm rejection");
    await expect(page.getByText("Submission rejected.")).toBeVisible();
    await author.reload();
    await expect(author.getByText("Please add release notes.")).toBeVisible();
    await author.goto(base + "#Explore");
    await click(author, "Read Leaf Notes");
    await expect(author.locator(".appDescription")).toContainText(
      "Export your notes",
    );
    await click(page, "Add app");
    await fill(page, "Rain", "owner/rain");
    await click(page, "Publish app");
    await expect(page.getByText("App published.")).toBeVisible();
    await page.getByLabel("Filter listings").fill("LocalSend");
    await click(page, "Remove from store");
    await click(page, "Confirm removal");
    await expect(page.getByText("App removed from the store.")).toBeVisible();
    await author.goto(base + "#app/LocalSend%2FLocalSend");
    await author.reload();
    await expect(author.getByText(/no longer available/)).toBeVisible();
    await click(author, "Search");
    await expect(
      author.getByRole("button", { name: "Read LocalSend" }),
    ).toHaveCount(0);
    await expect(
      author.getByRole("button", { name: "Read Rain" }),
    ).toBeVisible();
    await click(page, /Removed · 1/);
    await click(page, "Restore app");
    await expect(page.getByText("App restored.")).toBeVisible();
    await page.goto(base + "#app/example%2Fleaf");
    await click(page, "Remove from store");
    await click(page, "Confirm removal");
    await expect(page.getByText(/no longer available/)).toBeVisible();
    expect((await api(author, "portal/mine")).items[1].status).toBe("Removed");
    await author.reload();
    await expect(
      author.getByRole("button", { name: "Read LocalSend" }),
    ).toBeVisible();
    await expect(
      author.getByRole("button", { name: "Read Leaf Notes" }),
    ).toHaveCount(0);
    // Even if external services return the removed repository with a
    // different case, the store should keep it out of the results.
    await author.route("https://api.github.com/search/**", (r) =>
      r.fulfill({
        json: {
          items: [
            { name: "Leaf", full_name: "Example/LEAF", owner: {} },
            { name: "Other", full_name: "Example/other", owner: {} },
          ],
        },
      }),
    );
    await author.getByRole("searchbox").fill("leaf");
    await expect(
      author.getByRole("button", { name: "Read Other" }),
    ).toBeVisible();
    await expect(author.getByRole("button", { name: "Read Leaf" })).toHaveCount(
      0,
    );
    await author.route("**/cached-data/trending/**", (r) =>
      r.fulfill({
        json: {
          repositories: [
            { name: "Leaf", fullName: "Example/LEAF" },
            { name: "Other", fullName: "Example/other" },
          ],
        },
      }),
    );
    await click(author, "Top Charts");
    await expect(author.locator(".card strong")).toHaveText(["Other"]);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(base + "#Admin");
    await click(page, /Published · /);
    await expect(page.locator(".inspection")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: info.outputPath("admin-mobile.png"),
      fullPage: true,
    });
    assign("--revoke");
    expect((await api(page, "portal/admin")).status).toBe(401);
  } finally {
    await author.close();
    server.close();
  }
});
