import { API_URL } from "./authApi";

export type RefreshMode = "normal" | "demo";

export interface DataRefreshSettings {
  mode: RefreshMode;
  intervalMs: number;
  revision: number;
}

export class DataRefreshError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "DataRefreshError";
    this.status = status;
  }
}

function parseSettings(body: unknown): DataRefreshSettings {
  if (!body || typeof body !== "object") {
    throw new DataRefreshError("Phản hồi cấu hình không hợp lệ.", 0);
  }

  const envelope = body as {
    success?: unknown;
    data?: { refreshSettings?: unknown };
  };
  const value = envelope.data?.refreshSettings;

  if (
    envelope.success !== true ||
    !value ||
    typeof value !== "object"
  ) {
    throw new DataRefreshError("Phản hồi cấu hình không hợp lệ.", 0);
  }

  const settings = value as Record<string, unknown>;
  const expectedInterval =
    settings.mode === "normal"
      ? 30_000
      : settings.mode === "demo"
        ? 5_000
        : null;

  if (
    expectedInterval === null ||
    settings.intervalMs !== expectedInterval ||
    typeof settings.revision !== "number" ||
    !Number.isSafeInteger(settings.revision) ||
    settings.revision < 0
  ) {
    throw new DataRefreshError("Phản hồi cấu hình không hợp lệ.", 0);
  }

  return {
    mode: settings.mode as RefreshMode,
    intervalMs: expectedInterval,
    revision: settings.revision,
  };
}

async function requestSettings(
  token?: string,
  change?: { mode: RefreshMode; expectedRevision: number },
  signal?: AbortSignal,
): Promise<DataRefreshSettings> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal?.addEventListener("abort", abort, { once: true });
  if (signal?.aborted) abort();

  const timeout = window.setTimeout(abort, 70_000);

  try {
    const response = await fetch(`${API_URL}/data-refresh-settings`, {
      method: change ? "PATCH" : "GET",
      cache: "no-store",
      headers: change
        ? {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          }
        : undefined,
      body: change ? JSON.stringify(change) : undefined,
      signal: controller.signal,
    });

    if (!response.ok) {
      const message =
        response.status === 401
          ? "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."
          : response.status === 403
            ? "Tài khoản không có quyền thay đổi cấu hình."
            : response.status === 409
              ? "Cấu hình đã thay đổi. Hãy tải lại trước khi chọn chế độ."
              : response.status === 400
                ? "Yêu cầu thay đổi cấu hình không hợp lệ."
                : "Không thể truy cập cấu hình làm mới. Vui lòng thử lại.";

      throw new DataRefreshError(message, response.status);
    }

    const settings = parseSettings(await response.json());

    if (change) {
      window.dispatchEvent(
        new CustomEvent("floodguard:data-refresh-settings", {
          detail: settings,
        }),
      );

      // Synchronize other tabs without persisting settings in localStorage.
      // A notification failure must not turn a committed update into an error.
      try {
        if (typeof BroadcastChannel !== "undefined") {
          const channel = new BroadcastChannel("floodguard-data-refresh");
          channel.postMessage(settings);
          channel.close();
        }
      } catch {
        // Other tabs can still discover the setting through GET.
      }
    }

    return settings;
  } catch (error) {
    if (error instanceof DataRefreshError) throw error;

    throw new DataRefreshError(
      change
        ? "Chưa xác định được kết quả lưu. Hãy tải lại để kiểm tra chế độ hiện tại."
        : "Không thể tải cấu hình làm mới. Vui lòng thử lại.",
      0,
    );
  } finally {
    window.clearTimeout(timeout);
    signal?.removeEventListener("abort", abort);
  }
}

export function getDataRefreshSettings(signal?: AbortSignal) {
  return requestSettings(undefined, undefined, signal);
}

export function updateDataRefreshSettings(
  token: string,
  mode: RefreshMode,
  expectedRevision: number,
  signal?: AbortSignal,
) {
  return requestSettings(token, { mode, expectedRevision }, signal);
}