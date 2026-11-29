const { eventWork } = require("./warning-v2-work-signal");
const { writeDeliveryTrace } = require("./warning-v2-delivery-trace");
function productionWorker() {
  const { db } = require("../config/firebase");
  const { createWarningZonesService } = require("./warning-v2-zones.service");
  return require("./warning-v2-event-worker.service").createWarningV2EventWorker({ db, zonesService: createWarningZonesService({ db }), onTrace: writeDeliveryTrace });
}

function startWarningV2EventWorker({ enabled = process.env.FLOOD_WARNING_V2_EVENT_WORKER_ENABLED === "true",
  createWorker = productionWorker, intervalMs = 15000, setTimer = setTimeout, clearTimer = clearTimeout,
  signal = eventWork,
  onSummary = () => {}, onFailure = () => console.warn("[WarningV2Worker] SCAN_FAILED") } = {}) {
  if (enabled !== true) return async () => {};
  if (!Number.isSafeInteger(intervalMs) || intervalMs < 1000 || intervalMs > 300000) throw new Error("Invalid worker interval");
  const worker = createWorker();
  let stopped = false, timer = null, inFlight = null, wakeRequested = false;
  const eventIds = new Set();
  function takeHints(limit = 20) {
    if (stopped) return [];
    const ids = [...eventIds].slice(0, limit);
    for (const id of ids) eventIds.delete(id);
    return ids;
  }
  function schedule(delay) {
    timer = setTimer(() => {
      timer = null;
      if (stopped) return;
      wakeRequested = false;
      const hints = takeHints();
      inFlight = Promise.resolve().then(() => worker.tick({ eventIds: hints, takeHints })).then((summary) => {
        if (summary.failedScans.length) onFailure();
        onSummary(summary);
      }).catch(() => onFailure()).finally(() => {
        inFlight = null;
        if (!stopped) schedule(wakeRequested || eventIds.size ? 0 : intervalMs);
      });
    }, delay);
    timer?.unref?.();
  }
  const unsubscribe = signal.subscribe((eventId) => {
    if (stopped) return;
    // Overflow is recovered by the periodic scan; hints never replace the queue.
    if (typeof eventId === "string" && eventIds.size < 20) eventIds.add(eventId);
    if (typeof eventId !== "string") wakeRequested = true;
    if (!inFlight) {
      if (timer !== null) clearTimer(timer);
      schedule(0);
    }
  });
  schedule(0);
  return async () => {
    stopped = true;
    unsubscribe();
    if (timer !== null) { clearTimer(timer); timer = null; }
    if (inFlight) await inFlight;
  };
}
module.exports = { startWarningV2EventWorker };
