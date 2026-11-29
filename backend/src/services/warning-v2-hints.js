const { runBounded } = require("./warning-v2-bounded");

// Cooperative checkpoints share the same worker, never a second overlapping tick.
// Cap distinct hinted items per tick so recovery scans still make progress.
function createHintDrain({ eventIds = [], takeHints = () => [], handle, concurrency = 1 }) {
  const initial = [...new Set(eventIds)].slice(0, 20), seen = new Set();
  let draining = false;
  return async function drain() {
    if (draining || seen.size >= 20) return;
    const remaining = 20 - seen.size;
    const ids = (initial.length ? initial.splice(0, remaining) : takeHints(remaining))
      .filter((id) => !seen.has(id)).slice(0, remaining);
    for (const id of ids) seen.add(id);
    draining = true;
    try { await runBounded(ids, handle, concurrency); }
    finally { draining = false; }
  };
}
module.exports = { createHintDrain };
