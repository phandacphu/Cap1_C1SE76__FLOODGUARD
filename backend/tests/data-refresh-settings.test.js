"use strict";

const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  createDataRefreshSettingsService,
} = require("../src/services/data-refresh-settings.service");

function fixture() {
  const records = new Map([
    ["users/admin", { role: "admin", isActive: true }],
    ["users/resident", { role: "resident", isActive: true }],
    ["users/disabled", { role: "admin", isActive: false }],
  ]);

  let now = 1000;
  let reads = 0;
  let writes = 0;
  let failReads = false;
  let failCommit = false;

  function snapshot(path) {
    const value = records.get(path);
    return {
      exists: records.has(path),
      data: () => value === undefined ? undefined : structuredClone(value),
    };
  }

  const db = {
    collection(name) {
      return {
        doc(id) {
          const path = `${name}/${id}`;
          return {
            path,
            async get() {
              reads += 1;
              if (failReads) throw new Error("database unavailable");
              return snapshot(path);
            },
          };
        },
      };
    },
    async runTransaction(callback) {
      const staged = [];
      const result = await callback({
        get: async (ref) => snapshot(ref.path),
        set: (ref, value) => staged.push([ref.path, structuredClone(value)]),
      });
      if (failCommit) throw new Error("commit unavailable");
      for (const [path, value] of staged) {
        records.set(path, value);
        writes += 1;
      }
      return result;
    },
  };

  const service = createDataRefreshSettingsService({
    db,
    clock: () => now,
    cacheMs: 2000,
  });

  return {
    service, records,
    advance(ms) { now += ms; },
    failReads() { failReads = true; },
    failCommit() { failCommit = true; },
    get reads() { return reads; },
    get writes() { return writes; },
  };
}

function code(expected) {
  return (error) => error.code === expected;
}

test("missing configuration defaults to normal without writing", async () => {
  const f = fixture();
  assert.deepEqual(await f.service.read(), {
    mode: "normal", intervalMs: 30000, revision: 0,
  });
  assert.equal(f.writes, 0);
});

test("admin can enable demo and return to normal", async () => {
  const f = fixture();
  assert.deepEqual(
    await f.service.update("admin", { mode: "demo", expectedRevision: 0 }),
    { mode: "demo", intervalMs: 5000, revision: 1 },
  );
  assert.deepEqual(
    await f.service.update("admin", { mode: "normal", expectedRevision: 1 }),
    { mode: "normal", intervalMs: 30000, revision: 2 },
  );
  assert.equal(f.writes, 2);
});

test("current stored role and active state are checked", async () => {
  const f = fixture();
  await assert.rejects(
    f.service.update("resident", { mode: "demo", expectedRevision: 0 }),
    code("ROLE_FORBIDDEN"),
  );
  await assert.rejects(
    f.service.update("disabled", { mode: "demo", expectedRevision: 0 }),
    code("ACCOUNT_INACTIVE"),
  );
  await assert.rejects(
    f.service.update("missing", { mode: "demo", expectedRevision: 0 }),
    code("AUTH_REQUIRED"),
  );
  assert.equal(f.writes, 0);
});

test("stale admin revision cannot overwrite a newer setting", async () => {
  const f = fixture();
  await f.service.update("admin", { mode: "demo", expectedRevision: 0 });
  await assert.rejects(
    f.service.update("admin", { mode: "normal", expectedRevision: 0 }),
    code("REFRESH_REVISION_CONFLICT"),
  );
  assert.equal((await f.service.read()).mode, "demo");
});

test("same mode is a no-op", async () => {
  const f = fixture();
  await f.service.update("admin", { mode: "demo", expectedRevision: 0 });
  await f.service.update("admin", { mode: "demo", expectedRevision: 1 });
  assert.equal(f.writes, 1);
});

test("arbitrary interval and unknown properties are rejected", async () => {
  const f = fixture();
  for (const body of [
    { mode: "fast", expectedRevision: 0 },
    { mode: "demo", expectedRevision: "0" },
    { mode: "demo", expectedRevision: 0, intervalMs: 1 },
    { mode: "demo" },
    null,
  ]) {
    await assert.rejects(
      f.service.update("admin", body),
      code("INVALID_REFRESH_SETTINGS"),
    );
  }
  assert.equal(f.writes, 0);
});

test("concurrent reads share a cached load; cache expires", async () => {
  const f = fixture();
  await Promise.all([f.service.read(), f.service.read(), f.service.read()]);
  assert.equal(f.reads, 1);
  await f.service.read();
  assert.equal(f.reads, 1);
  f.advance(2001);
  await f.service.read();
  assert.equal(f.reads, 2);
});

test("a successful change invalidates the previous cached mode", async () => {
  const f = fixture();
  await f.service.read();
  await f.service.update("admin", { mode: "demo", expectedRevision: 0 });
  assert.equal((await f.service.read()).mode, "demo");
});

test("invalid stored settings are reported rather than presented as normal", async () => {
  const f = fixture();
  f.records.set("system_settings/data_refresh", { mode: "invalid", revision: 1 });
  await assert.rejects(f.service.read(), code("REFRESH_SETTINGS_INVALID"));
});

test("read and commit failures propagate without reporting success", async () => {
  const f = fixture();
  f.failReads();
  await assert.rejects(f.service.read(), /database unavailable/);

  const g = fixture();
  g.failCommit();
  await assert.rejects(
    g.service.update("admin", { mode: "demo", expectedRevision: 0 }),
    /commit unavailable/,
  );
  assert.equal(g.records.has("system_settings/data_refresh"), false);
  assert.equal(g.writes, 0);
});