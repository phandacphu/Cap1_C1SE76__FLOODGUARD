const { test } = require("node:test");
const assert = require("node:assert/strict");
const { runBounded } = require("../src/services/warning-v2-bounded");
const { eventWork, pushWork } = require("../src/services/warning-v2-work-signal");
const { writeDeliveryTrace } = require("../src/services/warning-v2-delivery-trace");
const { createTestDb: createSharedTestDb } = require("./helpers/warning-v2-test-db");
// Timing/failure scenarios isolate a single eligible account. Multi-role fan-out has its own suite.
function createTestDb() { const e = createSharedTestDb(); e.put("users/rescue", { role: "rescue", isActive: false }); return e; }
const { createFloodWarningV2Service } = require("../src/services/flood-warning-v2.service");
const { createWarningV2EventWorker, WORKER_COLLECTIONS: W } = require("../src/services/warning-v2-event-worker.service");
const h = require("./helpers/warning-v2-geography");
const { randomUUID } = require("node:crypto");
const delay = ms => new Promise(r => setTimeout(r, ms));
const { createHintDrain } = require("../src/services/warning-v2-hints");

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

test("a committed recipient job wakes sender before a blocked sibling and page cursor finish", async () => {
  const e = createTestDb(), hints = [];
  e.put("users/zz-slow", { role: "resident", isActive: true });
  const api = createFloodWarningV2Service({ db: e.db });
  const alert = (await api.create("admin", randomUUID(), { title: "TEST", content: "TEST" })).floodAlert;
  const original = e.db.runTransaction;
  let release, blocked;
  const gate = new Promise(resolve => { release = resolve; });
  const reached = new Promise(resolve => { blocked = resolve; });
  e.db.runTransaction = fn => original(tx => fn({ ...tx, async get(ref) {
    if (ref.path === "users/zz-slow") { blocked(); await gate; }
    return tx.get(ref);
  } }));
  const off = pushWork.subscribe(id => {
    assert.ok(e.records.has(`${W.deliveries}/${id}`), "Hint must follow durable commit");
    hints.push(id);
  });
  const worker = createWarningV2EventWorker({ db: e.db, zonesService: { load: async () => h.zones() } });
  const preparing = worker.processGeneralEvent(require("../src/services/flood-warning-v2-contract").hash([alert.id, "general"]));
  try {
    await reached; await new Promise(resolve => setImmediate(resolve));
    assert.equal(hints.length, 1, "Fast resident must not wait for the slow sibling");
  } finally { release(); await preparing; off(); }
  assert.equal(hints.length, 2);
});

test("worker services a hint arriving mid-tick beyond the recovery cursor", async () => {
  const e = createTestDb();
  const api = createFloodWarningV2Service({ db: e.db });
  const alert = (await api.create("admin", randomUUID(), { title: "TEST", content: "TEST" })).floodAlert;
  const id = require("../src/services/flood-warning-v2-contract").hash([alert.id, "general"]);
  e.put(`${W.cursors}/scan_events`, { cursor: "zzzz", pass: 1 });
  let checkpoints = 0;
  const worker = createWarningV2EventWorker({ db: e.db, zonesService: { load: async () => h.zones() } });
  await worker.tick({ takeHints: () => ++checkpoints === 3 ? [id] : [] });
  assert.equal(e.count(W.deliveries), 1);
});

test("hint checkpoints are bounded per tick, deduplicate and cannot recurse or overlap", async () => {
  const handled = []; let active = 0, maximum = 0, next = 0;
  const drain = createHintDrain({ eventIds: ["initial", "initial"], concurrency: 4,
    takeHints: limit => Array.from({ length: limit }, () => `next-${next++}`),
    async handle(id) { active++; maximum = Math.max(maximum, active); await drain(); await delay(1); handled.push(id); active--; } });
  for (let i = 0; i < 10; i++) await drain();
  assert.equal(handled.length, 20); assert.equal(new Set(handled).size, 20);
  assert.equal(maximum, 4); assert.equal(active, 0);
});

test("partial fan-out failure retains page cursor while committed hints replay without duplicate jobs", async () => {
  const e = createTestDb(), api = createFloodWarningV2Service({ db: e.db });
  e.put("users/zz-failing", { role: "resident", isActive: true });
  const alert = (await api.create("admin", randomUUID(), { title: "TEST", content: "TEST" })).floodAlert;
  const eventId = require("../src/services/flood-warning-v2-contract").hash([alert.id, "general"]);
  const worker = createWarningV2EventWorker({ db: e.db, zonesService: { load: async () => h.zones() } });
  const original = e.db.runTransaction; let fail = true;
  e.db.runTransaction = fn => original(tx => fn({ ...tx, async get(ref) {
    if (fail && ref.path === "users/zz-failing") throw new Error("TEST failure");
    return tx.get(ref);
  } }));
  const hints = [], off = pushWork.subscribe(id => hints.push(id));
  try {
    await assert.rejects(worker.processGeneralEvent(eventId));
    assert.equal(e.records.get(`${W.events}/${eventId}`).fanout, undefined);
    assert.equal(e.count(W.deliveries), 1); assert.equal(hints.length, 1);
    fail = false; await worker.processGeneralEvent(eventId);
    assert.equal(e.count(W.deliveries), 2); assert.equal(new Set(hints).size, 2);
    assert.equal(hints.length, 2);
  } finally { off(); }
});
