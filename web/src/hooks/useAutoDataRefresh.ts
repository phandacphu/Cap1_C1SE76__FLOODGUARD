import { useEffect, useSyncExternalStore } from "react";
import {
  getDataRefreshInterval,
  subscribeDataRefresh,
} from "../api/dataRefreshRuntime";

interface AutoDataRefreshOptions {
  enabled: boolean;
  busy: boolean;
  blocked?: boolean;
}

export function useAutoDataRefresh(
  refresh: () => void,
  { enabled, busy, blocked = false }: AutoDataRefreshOptions,
) {
  const intervalMs = useSyncExternalStore(
    subscribeDataRefresh,
    getDataRefreshInterval,
    () => 30_000,
  );

  useEffect(() => {
    if (!enabled || busy || blocked) return;

    let disposed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    function schedule(delay: number) {
      clearTimeout(timer);
      if (disposed || document.hidden) return;

      timer = setTimeout(() => {
        if (!disposed && !document.hidden) refresh();
      }, delay);
    }

    function visibilityChanged() {
      clearTimeout(timer);
      if (!document.hidden) schedule(0);
    }

    schedule(intervalMs);
    document.addEventListener("visibilitychange", visibilityChanged);

    return () => {
      disposed = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", visibilityChanged);
    };
  }, [enabled, busy, blocked, intervalMs, refresh]);
}