// Only the server operator can grant or revoke the single super admin seat.
import { DatabaseSync } from "node:sqlite";
import { existsSync } from "node:fs";
const database = process.env.AUTH_DB || ".data/store.sqlite";
const [account, ...extra] = process.argv.slice(2);
if (!account || extra.length || !existsSync(database)) {
  console.error(
    "Register on the running website, then run npm run admin -- ACCOUNT_ID with the ID shown in Profile. Use --revoke to disable admin access.",
  );
  process.exit(1);
}
const db = new DatabaseSync(database);
db.exec("PRAGMA busy_timeout=5000; BEGIN IMMEDIATE");
try {
  const user =
    account === "--revoke"
      ? null
      : db.prepare("SELECT id FROM accounts WHERE id=?").get(account);
  if (!user && account !== "--revoke")
    throw new Error("Account ID not found in the configured database.");
  db.exec(
    "DELETE FROM sessions WHERE account IN (SELECT account FROM store_admin); DELETE FROM store_admin;",
  );
  if (user) {
    db.prepare("INSERT INTO store_admin VALUES (1,?)").run(user.id);
    db.prepare("DELETE FROM sessions WHERE account=?").run(user.id);
  }
  db.exec("COMMIT");
  console.log(
    user
      ? "Super admin assigned. Log in again at /#Admin."
      : "Super admin access revoked.",
  );
} catch (error) {
  db.exec("ROLLBACK");
  console.error(error.message);
  process.exitCode = 1;
} finally {
  db.close();
}
