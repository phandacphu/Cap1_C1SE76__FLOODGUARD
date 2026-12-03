const { test } = require("node:test");
const assert = require("node:assert/strict");
const { startWarningV2EventWorker } = require("../src/services/warning-v2-event-scheduler.service");
const flush = () => new Promise((resolve) => setImmediate(resolve));
function timers() {
  const pending = new Map(); let next = 0;
  return { pending, setTimer(fn, delay) { const id = ++next; pending.set(id, { fn, delay }); return id; },
    clearTimer(id) { pending.delete(id); }, fire() { const [id, timer] = pending.entries().next().value; pending.delete(id); timer.fn(); } };
}
test("scheduler disabled by default does not initialize Firebase or schedule work", async () => {
  const t = timers(); let created = 0;
  for (const enabled of [false, "true", undefined]) {
    const previous = process.env.FLOOD_WARNING_V2_EVENT_WORKER_ENABLED; delete process.env.FLOOD_WARNING_V2_EVENT_WORKER_ENABLED;
    try { const stop = startWarningV2EventWorker({ enabled, createWorker() { created++; }, ...t }); await stop(); }
    finally { if (previous === undefined) delete process.env.FLOOD_WARNING_V2_EVENT_WORKER_ENABLED; else process.env.FLOOD_WARNING_V2_EVENT_WORKER_ENABLED = previous; }
  }
  assert.equal(created, 0); assert.equal(t.pending.size, 0);
});
test("scheduler never overlaps ticks and stop waits for in-flight work without rescheduling", async () => {
  const t = timers(); let done, calls = 0;
  const stop = startWarningV2EventWorker({ enabled: true, createWorker: () => ({ tick() { calls++; return new Promise((r) => { done = r; }); } }), ...t });
  t.fire(); await flush(); assert.equal(calls, 1); assert.equal(t.pending.size, 0);
  let stopped = false; const ending = stop().then(() => { stopped = true; }); await flush(); assert.equal(stopped, false);
  done({ failedScans: [] }); await ending; assert.equal(stopped, true); assert.equal(t.pending.size, 0);
});
test("scheduler contains worker failure and retries on the next interval; malformed configuration rejected", async () => {
  const t = timers(); let errors = 0;
  const stop = startWarningV2EventWorker({ enabled: true, createWorker: () => ({ async tick() { throw new Error("PRIVATE_DB_ERROR"); } }),
    onFailure: () => { errors++; }, ...t });
  t.fire(); await flush(); assert.equal(errors, 1); assert.equal(t.pending.size, 1);
  assert.equal([...t.pending.values()][0].delay, 15000); await stop(); assert.equal(t.pending.size, 0);
  assert.throws(() => startWarningV2EventWorker({ enabled: true, intervalMs: 0 }), /Invalid worker interval/);
});

const { createWorkSignal } = require("../src/services/warning-v2-work-signal");
test("commit hints wake idle worker immediately, coalesce during a tick, and unsubscribe on stop", async () => {
  const t = timers(), signal = createWorkSignal(), seen = []; let finish;
  const stop = startWarningV2EventWorker({ enabled: true, signal, ...t,
    createWorker: () => ({ tick(options) { seen.push(options.eventIds); return new Promise(r => { finish = r; }); } }) });
  t.fire(); await flush();
  signal.notify("new-a"); signal.notify("new-a"); signal.notify("new-b");
  assert.equal(t.pending.size, 0); assert.equal(seen.length, 1);
  finish({ failedScans: [] }); await flush();
  assert.equal([...t.pending.values()][0].delay, 0);
  t.fire(); await flush(); assert.deepEqual(seen[1], ["new-a", "new-b"]);
  finish({ failedScans: [] }); await flush();
  assert.equal([...t.pending.values()][0].delay, 15000);
  signal.notify("new-c"); assert.equal(t.pending.size, 1);
  assert.equal([...t.pending.values()][0].delay, 0);
  await stop(); signal.notify("after-stop"); assert.equal(t.pending.size, 0);
});
test("hints are bounded and disabled workers never subscribe", async () => {
  const signal = createWorkSignal(), t = timers(); let received;
  const stop = startWarningV2EventWorker({ enabled: true, signal, ...t,
    createWorker: () => ({ async tick(options) { received = options.eventIds; return { failedScans: [] }; } }) });
  for (let i = 0; i < 100; i++) signal.notify(`event-${i}`);
  assert.equal(t.pending.size, 1); t.fire(); await flush(); assert.equal(received.length, 20); await stop();
  const disabled = startWarningV2EventWorker({ enabled: false, signal: { subscribe() { assert.fail(); } } });
  await disabled();
});

test("busy worker consumes hints at checkpoints without overlapping ticks or redundant wake sweeps", async () => {
  const t = timers(), signal = createWorkSignal(); let options, finish, calls = 0;
  const stop = startWarningV2EventWorker({ enabled: true, signal, ...t,
    createWorker: () => ({ tick(value) { calls++; options = value; return new Promise(resolve => { finish = resolve; }); } }) });
  t.fire(); await flush();
  signal.notify("new-location"); signal.notify("new-location"); signal.notify("new-alert");
  assert.deepEqual(options.takeHints(1), ["new-location"]);
  assert.deepEqual(options.takeHints(20), ["new-alert"]);
  assert.equal(calls, 1); assert.equal(t.pending.size, 0);
  finish({ failedScans: [] }); await flush();
  assert.equal([...t.pending.values()][0].delay, 15000);
  await stop(); assert.deepEqual(options.takeHints(), []);
});
