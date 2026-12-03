
function createWorkSignal() {
  const listeners = new Set();
  return {
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    notify(eventId) {
      for (const listener of listeners) {
        try { listener(eventId); } catch {                                         }
      }
    },
  };
}
const eventWork = createWorkSignal();
const pushWork = createWorkSignal();
module.exports = { createWorkSignal, eventWork, pushWork };
