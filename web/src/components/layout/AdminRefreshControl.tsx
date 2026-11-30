import { useEffect, useRef, useState } from "react";
import {
  getDataRefreshSettings,
  updateDataRefreshSettings,
} from "../../api/dataRefreshApi";
import type { DataRefreshSettings } from "../../api/dataRefreshApi";
import { useAuth } from "../../context/AuthContext";
import {
  getDataRefreshSnapshot,
  subscribeDataRefresh,
} from "../../api/dataRefreshRuntime";

function keepNewestSettings(
  current: DataRefreshSettings | null,
  incoming: DataRefreshSettings,
): DataRefreshSettings {
  return current && current.revision > incoming.revision
    ? current
    : incoming;
}

function RefreshControlSession({ token }: { token: string }) {
  const [settings, setSettings] = useState<DataRefreshSettings | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const requestRef = useRef<AbortController | null>(null);

  useEffect(() => {
    function synchronizeConfirmedSettings() {
      const incoming = getDataRefreshSnapshot();

      setSettings((current) =>
        current ? keepNewestSettings(current, incoming) : current,
      );
    }

    const unsubscribe = subscribeDataRefresh(
      synchronizeConfirmedSettings,
    );
    synchronizeConfirmedSettings();

    return unsubscribe;
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    requestRef.current = controller;

    void getDataRefreshSettings(controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) {
          setSettings((current) => keepNewestSettings(current, value));
        }
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) {
          setError(
            failure instanceof Error
              ? failure.message
              : "Không thể tải cấu hình làm mới.",
          );
        }
      })
      .finally(() => {
        if (requestRef.current === controller) {
          requestRef.current = null;
          if (!controller.signal.aborted) setBusy(false);
        }
      });

    return () => {
      controller.abort();
      requestRef.current?.abort();
      requestRef.current = null;
    };
  }, []);

  async function act(reload: boolean) {
    if (requestRef.current) return;

    const controller = new AbortController();
    requestRef.current = controller;
    setBusy(true);
    setError("");

    try {
      const value =
        reload || !settings
          ? await getDataRefreshSettings(controller.signal)
          : await updateDataRefreshSettings(
              token,
              settings.mode === "demo" ? "normal" : "demo",
              settings.revision,
              controller.signal,
            );

      if (!controller.signal.aborted) {
        setSettings((current) => keepNewestSettings(current, value));
      }
    } catch (failure) {
      if (!controller.signal.aborted) {
        // A failed/uncertain mutation must be reconciled by GET.
        setSettings(null);
        setError(
          failure instanceof Error
            ? failure.message
            : "Không thể cập nhật cấu hình làm mới.",
        );
      }
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null;
        if (!controller.signal.aborted) setBusy(false);
      }
    }
  }

  const demo = settings?.mode === "demo";
  const label = busy
    ? "…"
    : !settings
      ? "Tải lại cấu hình"
      : demo
        ? "D"
        : "B";

  return (
    <div className="relative">
      <button
        type="button"
        disabled={busy}
        onClick={() => void act(!settings)}
        aria-label={
          !settings
            ? "Tải lại cấu hình làm mới dữ liệu"
            : demo
              ? "Chuyển sang chế độ bình thường 30 giây"
              : "Bật chế độ demo 5 giây"
        }
        title={
          settings
            ? `${demo ? "Demo · 5 giây" : "Bình thường · 30 giây"} — Bấm để chuyển chế độ`
            : "Tải cấu hình hiện tại từ máy chủ"
        }
        className={`inline-flex h-8 min-w-8 items-center justify-center rounded-lg border px-2 text-xs font-semibold transition disabled:cursor-wait disabled:opacity-60 ${
          demo
            ? "border-water bg-water/15 text-water"
            : "border-border bg-card text-text hover:border-water"
        }`}
      >
        {label}
      </button>

      {error && (
        <div
          role="alert"
          className="absolute right-0 top-full z-50 mt-2 w-72 rounded-xl border border-border bg-card p-3 text-xs text-text shadow-xl"
        >
          <p>{error}</p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void act(true)}
            className="mt-2 font-semibold text-water hover:underline disabled:opacity-60"
          >
            Tải lại cấu hình
          </button>
        </div>
      )}
    </div>
  );
}

export function AdminRefreshControl() {
  const { user, token } = useAuth();

  if (user?.role !== "ADMIN" || !token) return null;

  return <RefreshControlSession key={token} token={token} />;
}