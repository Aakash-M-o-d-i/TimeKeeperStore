import { execFileSync } from "node:child_process";
import { mkdtempSync, renameSync, rmdirSync } from "node:fs";
import { join } from "node:path";

// Explicit file list keeps credentials and the account database out of the ZIP.
const tmp = mkdtempSync("dist-web-");
const zip = join(tmp, "TimeKeeperStore-web.zip");
execFileSync("zip", [
  "-qr",
  zip,
  "dist",
  "server/auth.mjs",
  "server/portal.mjs",
  "server/admin.mjs",
  "src/catalog.json",
  "server/start.mjs",
  "package.json",
  "package-lock.json",
  ".env.example",
  "README.md",
]);
renameSync(zip, "downloads/TimeKeeperStore-web.zip");
rmdirSync(tmp);
