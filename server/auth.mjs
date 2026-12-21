import { createPortal } from "./portal.mjs";
import {
  randomBytes,
  randomUUID,
  scrypt,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { promisify } from "node:util";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { parseCookie } from "cookie";
import express from "express";
import { rateLimit } from "express-rate-limit";
import { OAuth2Client } from "google-auth-library";

const hashPassword = promisify(scrypt);
const lifetime = 7 * 24 * 3600 * 1000;
const digest = (value) => createHash("sha256").update(value).digest("hex");
const validEmail = (value) =>
  typeof value === "string" &&
  value.length <= 254 &&
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const publicUser = ({ id, email, name }) => ({ id, email, name });

async function derive(password, salt) {
  return hashPassword(password, salt, 64, {
    N: 131072,
    r: 8,
    p: 1,
    maxmem: 160 * 1024 * 1024,
  });
}

export function createAuth({
  database = process.env.AUTH_DB || ".data/store.sqlite",
  clientId = process.env.GOOGLE_CLIENT_ID || "",
  google = new OAuth2Client(),
  origin = process.env.APP_ORIGIN,
} = {}) {
  if (database !== ":memory:")
    mkdirSync(dirname(database), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(database);
  db.exec(`
 PRAGMA foreign_keys = ON;
 PRAGMA busy_timeout = 5000;
 CREATE TABLE IF NOT EXISTS accounts(
 id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
 password BLOB, salt BLOB, google_sub TEXT UNIQUE
 );
 CREATE TABLE IF NOT EXISTS sessions(
 hash TEXT PRIMARY KEY, account TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 expires INTEGER NOT NULL
 );
 CREATE INDEX IF NOT EXISTS expiry ON sessions(expires);
 `);
  const app = express();
  app.disable("x-powered-by");
  const cookie = "tks_session";
  const failure = (res, status, error) => res.status(status).json({ error });
  app.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    const site = origin
      ? new URL(origin).origin
      : req.protocol + "://" + req.get("host");
    const secure = site.startsWith("https://");
    res.locals.options = { httpOnly: true, secure, sameSite: "lax", path: "/" };
    if (
      req.method !== "GET" &&
      (req.method !== "POST" ||
        req.get("origin") !== site ||
        !req.is("application/json") ||
        req.get("X-Time-Keeper") !== "web")
    ) {
      return failure(
        res,
        403,
        "Please submit this form from Time Keeper Store.",
      );
    }
    const token = parseCookie(req.headers.cookie || "")[cookie];
    res.locals.session = token ? digest(token) : null;
    next();
  });
  const portal = createPortal(db);
  const role = (user) =>
    portal.isAdmin(user.id)
      ? { ...publicUser(user), isAdmin: true }
      : publicUser(user);
  const account = db.prepare(
    "SELECT id,email,name FROM accounts JOIN sessions ON account=id WHERE hash=? AND expires>?",
  );
  app.use((req, res, next) => {
    const user = account.get(res.locals.session, Date.now());
    res.locals.user = user ? role(user) : null;
    next();
  });
  app.get("/session", (req, res) =>
    res.json({ user: res.locals.user, clientId, policy: portal.snapshot() }),
  );
  app.use("/portal", portal.router);
  const revoke = (res) =>
    db
      .prepare("DELETE FROM sessions WHERE hash=? OR expires<=?")
      .run(res.locals.session, Date.now());
  function login(res, user) {
    revoke(res);
    const token = randomBytes(32).toString("base64url");
    db.prepare("INSERT INTO sessions VALUES (?,?,?)").run(
      digest(token),
      user.id,
      Date.now() + lifetime,
    );
    res
      .cookie(cookie, token, { ...res.locals.options, maxAge: lifetime })
      .json({ user: role(user) });
  }
  app.post("/logout", (req, res) => {
    revoke(res);
    res.clearCookie(cookie, res.locals.options).json({ user: null });
  });
  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 30,
      standardHeaders: "draft-7",
      legacyHeaders: false,
      message: { error: "Please wait a few minutes before trying again." },
    }),
  );
  app.use(express.json({ limit: "12kb" }));
  const byEmail = db.prepare("SELECT * FROM accounts WHERE email=?");
  const conflict = (res) =>
    failure(
      res,
      409,
      "This email already has an account. Use the original login method.",
    );
  app.post(["/register", "/login"], async (req, res) => {
    const registering = req.path === "/register";
    const { email: raw, name: rawName, password } = req.body || {};
    const email = typeof raw === "string" ? raw.trim().toLowerCase() : "";
    const name = typeof rawName === "string" ? rawName.trim() : "";
    if (
      !validEmail(email) ||
      typeof password !== "string" ||
      password.length > 256 ||
      password.length < 10
    )
      return failure(
        res,
        400,
        "Enter a valid email and a password of 10 to 256 characters.",
      );
    if (registering && (!name || name.length > 80))
      return failure(res, 400, "Enter your name (up to 80 characters).");
    const existing = byEmail.get(email);
    const salt = existing?.salt || randomBytes(16);
    const hash = await derive(password, salt);
    if (!registering) {
      if (!existing?.password || !timingSafeEqual(existing.password, hash))
        return failure(res, 401, "Incorrect email or password.");
      return login(res, existing);
    }
    const id = randomUUID();
    const inserted = db
      .prepare(
        "INSERT INTO accounts(id,email,name,password,salt) VALUES(?,?,?,?,?) ON CONFLICT(email) DO NOTHING",
      )
      .run(id, email, name, hash, salt);
    if (!inserted.changes) return conflict(res);
    login(res, { id, email, name });
  });
  app.post("/google", async (req, res) => {
    if (!clientId)
      return failure(res, 503, "Google sign-in is not configured yet.");
    const { credential } = req.body || {};
    if (typeof credential !== "string" || !credential)
      return failure(res, 400, "Missing Google sign-in response.");
    let profile;
    try {
      const ticket = await google.verifyIdToken({
        idToken: credential,
        audience: clientId,
      });
      profile = ticket.getPayload();
    } catch {
      return failure(
        res,
        401,
        "Google sign-in could not be verified. Please try again.",
      );
    }
    if (
      !profile?.sub ||
      profile.email_verified !== true ||
      !validEmail(profile.email)
    )
      return failure(
        res,
        401,
        "Choose a Google account with a verified email.",
      );
    // Use Google's immutable subject. Never merge password accounts on an email match.
    const existing = db
      .prepare("SELECT id,email,name FROM accounts WHERE google_sub=?")
      .get(profile.sub);
    if (existing) return login(res, existing);
    const email = profile.email.toLowerCase();
    if (byEmail.get(email)) return conflict(res);
    const user = {
      id: randomUUID(),
      email,
      name: profile.name || email.split("@")[0],
    };
    db.prepare(
      "INSERT INTO accounts(id,email,name,google_sub) VALUES(?,?,?,?)",
    ).run(user.id, user.email, user.name, profile.sub);
    login(res, user);
  });
  app.use((error, req, res, next) => {
    if (error.status === 400 || error.status === 413)
      return failure(res, error.status, "Invalid form data.");
    return failure(res, 500, "Account service unavailable. Try again later.");
  });
  return app;
}
