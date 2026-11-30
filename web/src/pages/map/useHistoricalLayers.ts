import { useEffect, useRef, useState } from 'react';
import type { HistoricalLayerKey } from '../admin/flood-area/historicalMapService';
import { getEnabledHistoricalLayers, type HistoricalSnapshot } from './historicalLayerCache';
import {
  getDataRefreshInterval,
  subscribeDataRefresh,
} from '../../api/dataRefreshRuntime';

type LayerState = {
  snapshot: HistoricalSnapshot | null;
  error: string | null;
};

export function useHistoricalLayers(
  enabled: HistoricalLayerKey[],
  refreshToken: string,
) {
  const [layers, setLayers] =
    useState<Partial<Record<HistoricalLayerKey, LayerState>>>({});
  const lastToken = useRef(refreshToken);
  const keys = enabled.join(',');

  useEffect(() => {
    let disposed = false;
    let running = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const active = keys
      ? keys.split(',') as HistoricalLayerKey[]
      : [];
    const force = lastToken.current !== refreshToken;
    lastToken.current = refreshToken;

    function schedule() {
      clearTimeout(timer);
      if (disposed || document.hidden || !active.length) return;
      timer = setTimeout(() => void run(false), getDataRefreshInterval());
    }

    async function run(forceRead: boolean) {
      if (disposed || running || document.hidden || !active.length) return;

      clearTimeout(timer);
      running = true;

      try {
        const results = await getEnabledHistoricalLayers(active, forceRead);

        if (!disposed) {
          setLayers(previous => {
            const next = { ...previous };
            results.forEach(result => {
              next[result.key] = {
                snapshot:
                  result.snapshot ??
                  previous[result.key]?.snapshot ??
                  null,
                error: result.error,
              };
            });
            return next;
          });
        }
      } finally {
        running = false;
        schedule();
      }
    }

    const visible = () => {
      clearTimeout(timer);
      if (!document.hidden) void run(false);
    };

    const unsubscribe = active.length
      ? subscribeDataRefresh(() => {
          clearTimeout(timer);
          if (!running) schedule();
        })
      : () => {};

    document.addEventListener('visibilitychange', visible);
    void run(force);

    return () => {
      disposed = true;
      clearTimeout(timer);
      unsubscribe();
      document.removeEventListener('visibilitychange', visible);
    };
  }, [keys, refreshToken]);

  return layers;
}