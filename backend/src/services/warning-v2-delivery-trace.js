// No tokens, user IDs, bindings, GPS or alert text in timing logs.
const fields = ["stage", "alertId", "eventId", "targetId", "kind", "status", "code",
  "alertCreatedAt", "jobCreatedAt", "durationMs", "created", "scan", "failedScans"];
function writeDeliveryTrace(event) {
  console.info("[WarningV2Timing]", JSON.stringify({ at: new Date().toISOString(),
    ...Object.fromEntries(fields.filter((key) => event[key] !== undefined).map((key) => [key, event[key]])) }));
}
function traceSafely(callback, event) {
  try { callback(event); } catch { /* Observability must not change delivery. */ }
}
module.exports = { writeDeliveryTrace, traceSafely };
