const { test } = require("node:test");
const assert = require("node:assert/strict");
const { runBounded } = require("../src/services/warning-v2-bounded");
const { eventWork, pushWork } = require("../src/services/warning-v2-work-signal");
const { writeDeliveryTrace } = require("../src/services/warning-v2-delivery-trace");
const { createTestDb } = require("./helpers/warning-v2-test-db");
const { createFloodWarningV2Service } = require("../src/services/flood-warning-v2.service");
const { createWarningV2EventWorker, WORKER_COLLECTIONS: W } = require("../src/services/warning-v2-event-worker.service");
const h = require("./helpers/warning-v2-geography");
const { randomUUID } = require("node:crypto");
const delay = ms => new Promise(r => setTimeout(r, ms));

test("bounded work runs four independent items, drains after failure, and rejects invalid limits", async () => {
  let active = 0, maximum = 0; const seen = [];
  await runBounded(Array.from({ length: 17 }, (_, i) => i), async i => {
    active++; maximum = Math.max(maximum, active); await delay(2); seen.push(i); active--;
  });
  assert.equal(maximum, 4); assert.equal(new Set(seen).size, 17);
  await assert.rejects(runBounded([0, 1, 2, 3], async i => {
    active++; try { await delay(i ? 5 : 1); if (!i) throw new Error("TEST FAILURE"); } finally { active--; }
  }));
  assert.equal(active, 0);
  await runBounded([], () => assert.fail());
  for (const n of [0, 5, 1.5]) await assert.rejects(runBounded([], () => {}, n));
});

test("creation signals only after durable commit; rollback and trace/listener failures cannot break persistence", async () => {
  const e = createTestDb(), seen = [];
  const off = eventWork.subscribe(id => { assert.ok(e.records.get(`${W.events}/${id}`)); seen.push(id); });
  const brokenListener = eventWork.subscribe(() => { throw new Error("TEST PRIVATE"); });
  const api = createFloodWarningV2Service({ db: e.db, onTrace() { throw new Error("TEST PRIVATE"); } });
  try {
    e.failCommits(); await assert.rejects(api.create("admin", randomUUID(), { title: "TEST", content: "TEST" }));
    assert.equal(seen.length, 0);
    e.failCommits(false); const key = randomUUID(); await api.create("admin", key, { title: "TEST", content: "TEST" });
    await api.create("admin", key, { title: "TEST", content: "TEST" });
    assert.equal(seen.length, 2); assert.equal(seen[0], seen[1]); assert.equal(e.count(W.events), 1);
  } finally { off(); brokenListener(); }
});

test("new-alert hint bypasses an advanced cursor and durable replay cannot duplicate jobs", async () => {
  const e = createTestDb(), hints = [], traces = [];
  const off = eventWork.subscribe(id => hints.push(id));
  const prepared = [], stopPush = pushWork.subscribe(id => { if (id) prepared.push(id); });
  const zonesService = { load: async () => h.zones() };
  try {
    const api = createFloodWarningV2Service({ db: e.db, zonesService });
    const alert = (await api.create("admin", randomUUID(), { title: "TEST", content: "TEST" })).floodAlert;
    e.put(`${W.cursors}/scan_events`, { cursor: "zzzz", pass: 1 });
    const worker = createWarningV2EventWorker({ db: e.db, zonesService, onTrace: x => traces.push(x) });
    await worker.tick({ eventIds: hints });
    assert.equal(e.count(W.deliveries), 1); assert.equal(prepared.length, 1);
    assert.equal(traces.find(x => x.stage === "general_prepared").alertId, alert.id);
    await worker.tick({ eventIds: hints }); assert.equal(e.count(W.deliveries), 1); assert.equal(prepared.length, 1);
  } finally { off(); stopPush(); }
});

test("timing logs allow correlation but exclude credentials, recipients, text and coordinates", () => {
  const original = console.info; let output;
  console.info = (...args) => { output = args.join(" "); };
  try { writeDeliveryTrace({ stage: "provider_result", alertId: "TEST", status: "accepted",
    fcmToken: "PRIVATE_TOKEN", residentId: "PRIVATE_USER", title: "PRIVATE_TEXT", latitude: 12 }); }
  finally { console.info = original; }
  assert.match(output, /provider_result/); assert.match(output, /"at":/);
  for (const value of ["PRIVATE_TOKEN", "PRIVATE_USER", "PRIVATE_TEXT", "latitude"]) assert.equal(output.includes(value), false);
});
