async function runBounded(items, handler, concurrency = 4) {
  if (!Number.isSafeInteger(concurrency) || concurrency < 1 || concurrency > 4) {
    throw new Error("Invalid warning work concurrency");
  }
  let next = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (next < items.length) {
      const index = next++;
      await handler(items[index], index);
    }
  });
  // Drain successful siblings before advancing a cursor, stopping or replaying.
  const results = await Promise.allSettled(runners);
  const failed = results.find((result) => result.status === "rejected");
  if (failed) throw failed.reason;
}
module.exports = { runBounded };
