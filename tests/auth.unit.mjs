import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createAuth } from "../server/auth.mjs";

async function service(t, options = {}) {
  const api = createAuth({ database: ":memory:", clientId: "", ...options });
  const server = api.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const origin = "http://127.0.0.1:" + server.address().port;
  let cookie = "";
  return async (path, body) => {
    const res = await fetch(origin + "/" + path, {
      method: body ? "POST" : "GET",
      headers: {
        origin,
        cookie,
        "Content-Type": "application/json",
        "X-Time-Keeper": "web",
      },
      body: JSON.stringify(body),
    });
    if (res.headers.has("set-cookie"))
      cookie = res.headers.get("set-cookie").split(";")[0];
    return { status: res.status, data: await res.json() };
  };
}
test("Google registration and login use a verified subject and configured audience", async (t) => {
  const clientId = "example.apps.googleusercontent.com";
  const google = {
    async verifyIdToken({ audience, idToken }) {
      assert.equal(audience, clientId);
      const payload = {
        email: "casey@example.com",
        sub: "subject",
        email_verified: true,
      };
      if (idToken === "unverified") payload.email_verified = false;
      return { getPayload: () => payload };
    },
  };
  const call = await service(t, { google, clientId });
  assert.equal((await call("session")).data.clientId, clientId);
  assert.equal(
    (await call("google", { credential: "unverified" })).status,
    401,
  );
  const first = await call("google", { credential: "verified" });
  assert.equal(first.data.user.email, "casey@example.com");
  assert.deepEqual((await call("session")).data.user, first.data.user);
  await call("logout", {});
  assert.equal((await call("session")).data.user, null);
  assert.equal(
    (await call("google", { credential: "verified" })).data.user.id,
    first.data.user.id,
  );
});
test("registration validates input and keeps account details private", async (t) => {
  const call = await service(t);
  const fields = {
    email: "ava@example.com",
    name: "Ava",
    password: "an-example-long-password",
  };
  assert.equal(
    (await call("register", { ...fields, password: "short" })).status,
    400,
  );
  const result = await call("register", fields);
  assert.deepEqual(Object.keys(result.data.user).sort(), [
    "email",
    "id",
    "name",
  ]);
  await call("logout", {});
  assert.equal((await call("register", fields)).status, 409);
  assert.equal(
    (await call("google", { credential: "unavailable" })).status,
    503,
  );
  assert.equal((await call("session")).data.user, null);
});
