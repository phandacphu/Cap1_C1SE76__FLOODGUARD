"use strict";

const INTERVALS = Object.freeze({ normal: 30000, demo: 5000 });

function failure(code, message, statusCode) {
  return Object.assign(new Error(message), { code, statusCode });
}

function parseStored(snapshot) {
  if (!snapshot.exists) return { mode: "normal", revision: 0 };
  const value = snapshot.data();
  if (
    !value ||
    !Object.hasOwn(INTERVALS, value.mode) ||
    !Number.isSafeInteger(value.revision) ||
    value.revision < 1
  ) {
    throw failure(
      "REFRESH_SETTINGS_INVALID",
      "Refresh settings are unavailable",
      503,
    );
  }
  return { mode: value.mode, revision: value.revision };
}

function publicSettings(value) {
  return {
    mode: value.mode,
    intervalMs: INTERVALS[value.mode],
    revision: value.revision,
  };
}

function checkActorId(actorId) {
  if (
    typeof actorId !== "string" ||
    !actorId.trim() ||
    actorId.includes("/") ||
    actorId === "." ||
    actorId === ".." ||
    /^__.*__$/.test(actorId) ||
    Buffer.byteLength(actorId, "utf8") > 1500
  ) {
    throw failure("AUTH_REQUIRED", "Authentication is required", 401);
  }
  return actorId.trim();
}

function ensureAdmin(snapshot) {
  if (!snapshot.exists) {
    throw failure("AUTH_REQUIRED", "Account no longer exists", 401);
  }
  const user = snapshot.data();
  if (user.isActive !== true) {
    throw failure("ACCOUNT_INACTIVE", "Account is inactive", 403);
  }
  if (user.role !== "admin") {
    throw failure("ROLE_FORBIDDEN", "Admin access required", 403);
  }
}

function validateBody(body) {
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    Object.keys(body).length !== 2 ||
    !Object.hasOwn(body, "mode") ||
    !Object.hasOwn(body, "expectedRevision") ||
    !Object.hasOwn(INTERVALS, body.mode) ||
    !Number.isSafeInteger(body.expectedRevision) ||
    body.expectedRevision < 0
  ) {
    throw failure(
      "INVALID_REFRESH_SETTINGS",
      "Expected mode and expectedRevision",
      400,
    );
  }
}

function createDataRefreshSettingsService({
  db,
  clock = Date.now,
  cacheMs = 2000,
}) {
  if (!db || !Number.isFinite(cacheMs) || cacheMs < 0) {
    throw new Error("Invalid refresh settings service dependencies");
  }

  const settingsRef = db.collection("system_settings").doc("data_refresh");
  let cache = null;
  let inFlight = null;
  let generation = 0;

  async function read() {
    if (cache && clock() < cache.expiresAt) {
      return publicSettings(cache.value);
    }
    if (inFlight) return inFlight;

    const startedGeneration = generation;
    const task = (async () => {
      const value = parseStored(await settingsRef.get());

      // A read started before a completed change cannot replace its result.
      if (startedGeneration !== generation) return read();

      cache = { value, expiresAt: clock() + cacheMs };
      return publicSettings(value);
    })();

    inFlight = task;
    try {
      return await task;
    } finally {
      if (inFlight === task) inFlight = null;
    }
  }

  async function update(actorId, body) {
    const id = checkActorId(actorId);
    validateBody(body);
    const actorRef = db.collection("users").doc(id);

    const result = await db.runTransaction(async (tx) => {
      ensureAdmin(await tx.get(actorRef));
      const current = parseStored(await tx.get(settingsRef));

      if (current.revision !== body.expectedRevision) {
        throw failure(
          "REFRESH_REVISION_CONFLICT",
          "Settings changed; reload before updating",
          409,
        );
      }

      if (current.mode === body.mode) return current;
      if (current.revision === Number.MAX_SAFE_INTEGER) {
        throw failure(
          "REFRESH_SETTINGS_INVALID",
          "Refresh settings revision limit reached",
          503,
        );
      }

      const next = {
        mode: body.mode,
        revision: current.revision + 1,
      };
      tx.set(settingsRef, {
        ...next,
        updatedBy: id,
        updatedAtMs: clock(),
      });
      return next;
    });

    // Invalidate this process's cached read after the transaction commits.
    // Other processes observe the change after their short cache expires.
    generation += 1;
    cache = null;
    inFlight = null;
    return publicSettings(result);
  }

  return { read, update };
}

module.exports = { createDataRefreshSettingsService };