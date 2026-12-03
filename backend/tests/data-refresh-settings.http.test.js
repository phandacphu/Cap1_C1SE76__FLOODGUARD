"use strict";

const assert = require("node:assert/strict");
const { test } = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");
const {
  createDataRefreshSettingsRouter,
} = require("../src/routes/data-refresh-settings.routes");

test("refresh settings HTTP contract and authorization", async (t) => {
  const oldSecret = process.env.JWT_SECRET;
  const secret = "local-test-only-refresh-settings-secret";
  process.env.JWT_SECRET = secret;

  let calls = 0;
  let behavior = "success";
  let receivedActor = null;
  let receivedBody = null;

  const app = express();
  app.use(express.json());
  app.use("/api/data-refresh-settings", createDataRefreshSettingsRouter({
    service: {
      async read() {
        if (behavior === "read-failure") {
          throw new Error("private database credentials must not leak");
        }
        return { mode: "normal", intervalMs: 30000, revision: 0 };
      },
      async update(actor, body) {
        calls += 1;
        receivedActor = actor;
        receivedBody = body;

        if (behavior === "inactive") {
          throw Object.assign(new Error("Account is inactive"), {
            code: "ACCOUNT_INACTIVE", statusCode: 403,
          });
        }
        if (behavior === "conflict") {
          throw Object.assign(new Error("Reload before updating"), {
            code: "REFRESH_REVISION_CONFLICT", statusCode: 409,
          });
        }
        if (behavior === "bad-body") {
          throw Object.assign(new Error("Invalid settings"), {
            code: "INVALID_REFRESH_SETTINGS", statusCode: 400,
          });
        }
        if (behavior === "commit-failure") {
          throw new Error("private commit details");
        }
        return { mode: "demo", intervalMs: 5000, revision: 1 };
      },
    },
  }));

  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });

  const url = `http://127.0.0.1:${server.address().port}/api/data-refresh-settings`;
  const token = (role, sub = "admin-test") =>
    jwt.sign({ sub, role }, secret, { algorithm: "HS256", expiresIn: "5m" });

  const patch = (bearer, body = { mode: "demo", expectedRevision: 0 }) =>
    fetch(url, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
      },
      body: JSON.stringify(body),
    });

  try {
    await t.test("GET exposes public settings with no-store", async () => {
      const response = await fetch(url);
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("cache-control"), "no-store");
      assert.deepEqual(await response.json(), {
        success: true,
        data: {
          refreshSettings: { mode: "normal", intervalMs: 30000, revision: 0 },
        },
      });
    });

    await t.test("missing or invalid token cannot update", async () => {
      const before = calls;
      assert.equal((await patch(null)).status, 401);
      assert.equal((await patch("invalid-token")).status, 401);
      assert.equal(calls, before);
    });

    await t.test("Resident and Rescue cannot update", async () => {
      const before = calls;
      assert.equal((await patch(token("resident"))).status, 403);
      assert.equal((await patch(token("rescue"))).status, 403);
      assert.equal(calls, before);
    });

    await t.test("Admin identity comes from JWT", async () => {
      const response = await patch(token("admin", "actual-admin"));
      assert.equal(response.status, 200);
      assert.equal(receivedActor, "actual-admin");
      assert.deepEqual(receivedBody, { mode: "demo", expectedRevision: 0 });
      assert.equal((await response.json()).data.refreshSettings.intervalMs, 5000);
    });

    await t.test("current account denial from service is preserved", async () => {
      behavior = "inactive";
      const response = await patch(token("admin"));
      assert.equal(response.status, 403);
      assert.equal((await response.json()).code, "ACCOUNT_INACTIVE");
    });

    await t.test("revision conflict is returned as 409", async () => {
      behavior = "conflict";
      const response = await patch(token("admin"));
      assert.equal(response.status, 409);
      assert.equal((await response.json()).code, "REFRESH_REVISION_CONFLICT");
    });

    await t.test("validation error is returned as 400", async () => {
      behavior = "bad-body";
      const response = await patch(token("admin"), { mode: "invalid" });
      assert.equal(response.status, 400);
    });

    await t.test("read failure is 503 without private details", async () => {
      behavior = "read-failure";
      const response = await fetch(url);
      assert.equal(response.status, 503);
      const body = await response.json();
      assert.equal(body.success, false);
      assert.equal(body.code, "REFRESH_SETTINGS_UNAVAILABLE");
      assert.equal(JSON.stringify(body).includes("credentials"), false);
    });

    await t.test("commit failure does not report success", async () => {
      behavior = "commit-failure";
      const response = await patch(token("admin"));
      assert.equal(response.status, 503);
      const body = await response.json();
      assert.equal(body.success, false);
      assert.equal(JSON.stringify(body).includes("private commit"), false);
    });
  } finally {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
    if (oldSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = oldSecret;
  }
});