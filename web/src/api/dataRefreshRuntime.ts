import { getDataRefreshSettings } from "./dataRefreshApi";
import type { DataRefreshSettings } from "./dataRefreshApi";

const EVENT_NAME = "floodguard:data-refresh-settings";
const CHANNEL_NAME = "floodguard-data-refresh";

const listeners = new Set<() => void>();
let settings: DataRefreshSettings = {
  mode: "normal",
  intervalMs: 30_000,
  revision: 0,
};
let timer: ReturnType<typeof setTimeout> | undefined;
let controller: AbortController | null = null;
let channel: BroadcastChannel | null = null;
let epoch = 0;

function valid(value: unknown): value is DataRefreshSettings {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<DataRefreshSettings>;

  return (
    (candidate.mode === "normal" || candidate.mode === "demo") &&
    candidate.intervalMs ===
      (candidate.mode === "demo" ? 5_000 : 30_000) &&
    typeof candidate.revision === "number" &&
    Number.isSafeInteger(candidate.revision) &&
    candidate.revision >= 0
  );
}

function accept(value: unknown) {
  if (!valid(value) || value.revision < settings.revision) return;

  // Equal revisions cannot replace already accepted settings.
  if (value.revision === settings.revision) return;

  // Notify subscribers whenever a newer revision is accepted.
  settings = value;

  for (const listener of listeners) listener();

  // Recalculate the settings-check timer after a mode change.
  if (listeners.size && !document.hidden && !controller) {
    schedule();
  }
}

function schedule() {
  clearTimeout(timer);
  if (!listeners.size || document.hidden) return;

  timer = setTimeout(() => void poll(), settings.intervalMs);
}

async function poll() {
  if (!listeners.size || document.hidden || controller) return;

  clearTimeout(timer);
  const startedEpoch = epoch;
  const request = new AbortController();
  controller = request;

  try {
    const value = await getDataRefreshSettings(request.signal);

    if (startedEpoch === epoch && !request.signal.aborted) {
      accept(value);
    }
  } catch {
    // Retain the last confirmed setting on a temporary read failure.
    // Before the first successful read, normal/30 seconds remains the default.
  } finally {
    if (startedEpoch === epoch && controller === request) {
      controller = null;
      schedule();
    }
  }
}

function onLocalChange(event: Event) {
  accept((event as CustomEvent<unknown>).detail);
}

function onVisibilityChange() {
  clearTimeout(timer);

  if (document.hidden) {
    controller?.abort();
  } else if (!controller) {
    void poll();
  }
}

function start() {
  epoch += 1;

  window.addEventListener(EVENT_NAME, onLocalChange);
  document.addEventListener("visibilitychange", onVisibilityChange);

  try {
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.onmessage = (event: MessageEvent<unknown>) => {
        accept(event.data);
      };
    }
  } catch {
    channel = null;
  }

  void poll();
}

function stop() {
  epoch += 1;
  clearTimeout(timer);
  controller?.abort();
  controller = null;
  channel?.close();
  channel = null;

  window.removeEventListener(EVENT_NAME, onLocalChange);
  document.removeEventListener("visibilitychange", onVisibilityChange);
}

export function getDataRefreshSnapshot(): DataRefreshSettings {
  return settings;
}

export function getDataRefreshInterval(): number {
  return settings.intervalMs;
}

export function subscribeDataRefresh(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) start();

  return () => {
    listeners.delete(listener);
    if (!listeners.size) stop();
  };
}