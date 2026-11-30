import { useAutoDataRefresh } from "../../hooks/useAutoDataRefresh";
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchAdminOverview, type AdminOverview } from "./adminApi";



interface State {
  overview: AdminOverview | null;

  round: number;
}





export function useAdminOverview(token: string | null, onUnauthorized: () => void) {
  const [state, setState] = useState<State>({ overview: null, round: -1 });
  const [round, setRound] = useState(0);


  const onUnauthorizedRef = useRef(onUnauthorized);
  useEffect(() => {
    onUnauthorizedRef.current = onUnauthorized;
  });

  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    void fetchAdminOverview(token).then((overview) => {
      if (cancelled) return;
      if (overview.unauthorized) {
        onUnauthorizedRef.current();
        return;
      }
      setState({ overview, round });
    });

    return () => {
      cancelled = true;
    };
  }, [token, round]);


  const refresh = useCallback(() => setRound((r) => r + 1), []);

  useAutoDataRefresh(refresh, {
    enabled: Boolean(token),
    busy: state.round !== round,
    blocked: state.overview?.unauthorized === true,
  });

  return {
    overview: state.overview,

    loading: state.round !== round,
    refresh,
  };
}