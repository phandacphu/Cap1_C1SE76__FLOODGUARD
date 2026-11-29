// Hints are process-local. Firestore remains the durable queue across restarts.
function createWorkSignal() {
  const listeners = new Set();
  return {
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    notify(eventId) {
      for (const listener of listeners) {
        try { listener(eventId); } catch { /* A hint cannot fail an API commit. */ }
      }
    },
  };
}
const eventWork = createWorkSignal();
const pushWork = createWorkSignal();
module.exports = { createWorkSignal, eventWork, pushWork };
