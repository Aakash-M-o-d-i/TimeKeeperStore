import express from "express";
import { rateLimit } from "express-rate-limit";
import catalog from "../src/catalog.json" with { type: "json" };

const bundled = new Map(catalog.map((a) => [a.repo.toLowerCase(), a]));
const categories = new Set([
  "AI",
  "Privacy",
  "Networking",
  "Media",
  "Social",
  "Reading",
  "Tools",
]);
const trim = (value) => (typeof value === "string" ? value.trim() : "");
function repository(input) {
  const repo = trim(input)
    .replace(/^https:\/\/github\.com\//i, "")
    .replace(/\/$/, "")
    .replace(/\.git$/i, "");
  return /^[a-z0-9][a-z0-9-]{0,38}\/[\w.-]{1,100}$/i.test(repo) &&
    ![".", ".."].includes(repo.split("/")[1])
    ? repo
    : null;
}
function listing(body) {
  const repo = repository(body.repo);
  const name = trim(body.name);
  const description = trim(body.description);
  const category = trim(body.category);
  const platforms = trim(body.platforms);
  if (
    !repo ||
    !name ||
    name.length > 80 ||
    !description ||
    description.length > 4000 ||
    !categories.has(category) ||
    !/^[AWML]{1,4}$/.test(platforms)
  )
    return null;
  return {
    repo,
    name,
    description,
    category,
    platforms: [...new Set(platforms)].join(""),
  };
}

export function createPortal(db) {
  db.exec(`
 CREATE TABLE IF NOT EXISTS store_admin(
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 account TEXT NOT NULL REFERENCES accounts(id)
 );
 CREATE TABLE IF NOT EXISTS submissions(
 id INTEGER PRIMARY KEY, repo TEXT COLLATE NOCASE NOT NULL, name TEXT NOT NULL,
 description TEXT NOT NULL,category TEXT NOT NULL,platforms TEXT NOT NULL,
 author TEXT NOT NULL REFERENCES accounts(id),created INTEGER NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('Pending','Published','Rejected')),
 reviewer TEXT REFERENCES accounts(id), reviewed INTEGER, reason TEXT
 );
 CREATE UNIQUE INDEX IF NOT EXISTS active_app ON submissions(repo) WHERE status!='Rejected';
 CREATE INDEX IF NOT EXISTS user_submissions ON submissions(author,created);
 CREATE TABLE IF NOT EXISTS removed_apps(
 repo TEXT COLLATE NOCASE PRIMARY KEY,name TEXT NOT NULL,description TEXT NOT NULL,
 category TEXT NOT NULL,platforms TEXT NOT NULL,removed INTEGER NOT NULL,
 moderator TEXT NOT NULL REFERENCES accounts(id)
 );`);
  const admin = db.prepare("SELECT 1 FROM store_admin WHERE account=?");
  const isAdmin = (id) => !!admin.get(id);
  const publicListings =
    db.prepare(`SELECT s.repo,s.name,s.description,s.category,s.platforms,s.reviewed AS published
 FROM submissions s WHERE s.status='Published' AND NOT EXISTS(SELECT 1 FROM removed_apps r WHERE r.repo=s.repo)
 ORDER BY s.reviewed DESC,s.id DESC`);
  const removed = db.prepare("SELECT repo FROM removed_apps");
  const snapshot = () => ({
    listings: publicListings.all(),
    removed: removed.all().map((r) => r.repo.toLowerCase()),
  });
  const all =
    db.prepare(`SELECT s.*,a.email AS authorEmail,a.name AS authorName FROM submissions s
 JOIN accounts a ON s.author=a.id ORDER BY s.created DESC,s.id DESC`);
  const own =
    db.prepare(`SELECT s.id,s.repo,s.name,s.description,s.category,s.platforms,s.created,s.reason,s.reviewed,
 CASE WHEN s.status='Published' AND r.repo IS NOT NULL THEN 'Removed' ELSE s.status END AS status
 FROM submissions s LEFT JOIN removed_apps r ON s.repo=r.repo WHERE s.author=? ORDER BY s.created DESC,s.id DESC`);
  const router = express.Router();
  const fail = (res, status, error) => res.status(status).json({ error });
  router.use((req, res, next) => {
    if (!res.locals.user) return fail(res, 401, "Please log in again.");
    next();
  });
  router.get("/mine", (req, res) =>
    res.json({ items: own.all(res.locals.user.id) }),
  );
  router.use("/admin", (req, res, next) => {
    if (!isAdmin(res.locals.user.id))
      return fail(res, 403, "Super admin access required.");
    next();
  });
  const adminData = () => ({
    items: all.all(),
    removedApps: db
      .prepare("SELECT * FROM removed_apps ORDER BY removed DESC")
      .all(),
    ...snapshot(),
  });
  router.get("/admin", (req, res) => res.json(adminData()));
  router.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 120,
      standardHeaders: "draft-7",
      legacyHeaders: false,
      message: { error: "Too many changes. Try again later." },
    }),
  );
  router.use(express.json({ limit: "32kb" }));
  const blocked = db.prepare("SELECT 1 FROM removed_apps WHERE repo=?");
  const insert =
    db.prepare(`INSERT INTO submissions (repo,name,description,category,platforms,author,created,status,reviewer,reviewed)
 SELECT ?,?,?,?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM removed_apps WHERE repo=?)
 ON CONFLICT DO NOTHING`);
  function add(req, res, publish) {
    const values = listing(req.body || {});
    if (!values)
      return fail(
        res,
        400,
        "Enter an app name, GitHub repository, description, category and platform.",
      );
    const { repo, name, description, category, platforms } = values;
    if (bundled.has(repo.toLowerCase()) || blocked.get(repo))
      return fail(res, 409, "This repository is already managed by the store.");
    const user = res.locals.user.id;
    const now = Date.now();
    const result = insert.run(
      repo,
      name,
      description,
      category,
      platforms,
      user,
      now,
      publish ? "Published" : "Pending",
      publish ? user : null,
      publish ? now : null,
      repo,
    );
    if (!result.changes)
      return fail(
        res,
        409,
        "This repository is already published or in review.",
      );
    res.status(201).json(publish ? adminData() : { items: own.all(user) });
  }
  router.post("/submit", (req, res) => add(req, res, false));
  router.post("/admin/add", (req, res) => add(req, res, true));
  router.post("/admin/review", (req, res) => {
    const { id, decision, reason } = req.body || {};
    const note = trim(reason);
    if (
      !Number.isSafeInteger(id) ||
      !["approve", "reject"].includes(decision) ||
      note.length > 500 ||
      (decision === "reject" && !note)
    )
      return fail(
        res,
        400,
        "Choose a decision and include a reason for rejection.",
      );
    const result = db
      .prepare(
        `UPDATE submissions SET status=?,reason=?,reviewer=?,reviewed=?
 WHERE id=? AND status='Pending' AND (?='reject' OR NOT EXISTS(SELECT 1 FROM removed_apps r WHERE r.repo=submissions.repo))`,
      )
      .run(
        decision === "approve" ? "Published" : "Rejected",
        decision === "reject" ? note : null,
        res.locals.user.id,
        Date.now(),
        id,
        decision,
      );
    if (!result.changes)
      return fail(
        res,
        409,
        "Already reviewed or removed. Refresh the queue before continuing.",
      );
    res.json(adminData());
  });
  router.post("/admin/remove", (req, res) => {
    const repo = repository(req.body?.repo);
    if (!repo) return fail(res, 400, "Enter a valid GitHub repository.");
    const app =
      bundled.get(repo.toLowerCase()) ||
      db
        .prepare(
          "SELECT * FROM submissions WHERE repo=? AND status='Published'",
        )
        .get(repo) ||
      req.body;
    const result = db
      .prepare(
        "INSERT INTO removed_apps VALUES(?,?,?,?,?,?,?) ON CONFLICT DO NOTHING",
      )
      .run(
        repo,
        trim(app.name).slice(0, 80) || repo,
        trim(app.description).slice(0, 4000),
        trim(app.category).slice(0, 40),
        trim(app.platforms).slice(0, 4),
        Date.now(),
        res.locals.user.id,
      );
    if (!result.changes) return fail(res, 409, "This app was already removed.");
    res.json(adminData());
  });
  router.post("/admin/restore", (req, res) => {
    const repo = repository(req.body?.repo);
    if (
      !repo ||
      !db.prepare("DELETE FROM removed_apps WHERE repo=?").run(repo).changes
    )
      return fail(res, 409, "This app is not on the removed list.");
    res.json(adminData());
  });
  return { router, isAdmin, snapshot };
}
