import { useMemo, useState, useEffect } from "react";
import { AdminHeader } from "../../../components/layout/AdminHeader";
import { AppShell } from "../../../components/layout/AppShell";
import { ADMIN_NAV } from "../../../components/layout/navConfig";
import { ConfirmDialog } from "../../../components/ui/ConfirmDialog";
import { useAuth } from "../../../context/AuthContext";
import { KpiCard } from "../components/KpiCard";
import { MockTag, Panel } from "../components/Panel";
import { AreaFormModal } from "./components/AreaFormModal";
import { DATA_SOURCE } from "./floodAreaService";
import { fetchHistoricalPoints } from "./historicalMapService";
import { fetchFloodAreaStatistics, type FloodAreaStatistics, type ManagedAreaSummary } from "./floodAreaStatistics";
import { FloodAreaTotals } from "./components/FloodAreaTotals";
import { listHistoricalAreas, getHistoricalArea, updateHistoricalArea, deleteHistoricalArea, type HistoricalFloodArea } from "./historicalFloodAreaService";
import { formatAreaId } from "./areaId";
import { AREA_TYPES, AREA_TYPE_LABEL, type AreaType, type FloodAreaInput, type FloodAreaItem } from "./floodAreaTypes";
import { useFloodAreas } from "./useFloodAreas";

interface HistoricalPointFeature {
  geometry: { coordinates: [number, number] };
  properties?: {
    id?: string;
    name?: string;
    data_period?: string;
    coordinate_status?: string;
    source_url?: string;
  } | null;
}

const SELECT =
  "rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text focus:border-water focus:outline-none";

const BANNER_WARN =
  "flex items-center justify-between gap-3 rounded-xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm text-warn";

const BTN_SMALL = "rounded border border-border px-2.5 py-1 text-xs hover:border-water/50";

const BTN_DANGER = "rounded border border-sos/50 px-2.5 py-1 text-xs text-sos hover:bg-sos/10";

const BTN_RETRY = "shrink-0 rounded border border-warn/50 px-3 py-1 text-xs";

type Dialog =
  | { kind: "form"; area: FloodAreaItem | null }
  | { kind: "delete"; area: FloodAreaItem }
  | { kind: "history-form"; area: HistoricalFloodArea }
  | { kind: "history-delete"; area: HistoricalFloodArea }
  | null;

type StatisticsLoad<T> = { key: string; data: T | null; error: string | null };

export default function FloodAreaManagementScreen() {
  const { token } = useAuth();
  const { areas, error, loading, revision, refresh, create, update, remove } = useFloodAreas();

  const isMock = DATA_SOURCE === "mock";

  const [historicalPoints, setHistoricalPoints] = useState<HistoricalPointFeature[]>([]);
  const [historicalAreas, setHistoricalAreas] = useState<HistoricalFloodArea[] | null>(null);
  const [openingHistoricalId, setOpeningHistoricalId] = useState<string | null>(null);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyRound, setHistoryRound] = useState(0);
  const [systemStats, setSystemStats] = useState<StatisticsLoad<FloodAreaStatistics> | null>(null);
  const [adminStats, setAdminStats] = useState<StatisticsLoad<ManagedAreaSummary> | null>(null);
  const statisticsKey = JSON.stringify([token, revision, historyRound]);
  const systemResult = systemStats?.key === statisticsKey ? systemStats : null;
  const adminResult = adminStats?.key === statisticsKey ? adminStats : null;

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<AreaType | "all" | "unclassified" | "history">("all");
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [timeoutUncertain, setTimeoutUncertain] = useState(false);
  const [uncertainName, setUncertainName] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);



  useEffect(() => {
    let mounted = true;
    void Promise.allSettled([listHistoricalAreas(), fetchHistoricalPoints()])
      .then(([catalog, points]) => {
        if (!mounted) return;
        const messages: string[] = [];
        if (catalog.status === "fulfilled") setHistoricalAreas(catalog.value);
        else messages.push(`Danh sách HIST: ${catalog.reason instanceof Error ? catalog.reason.message : "Không tải được dữ liệu."}`);
        if (points.status === "fulfilled") setHistoricalPoints(points.value.features as unknown as HistoricalPointFeature[]);
        else messages.push(`Lớp điểm: ${points.reason instanceof Error ? points.reason.message : "Không tải được dữ liệu."}`);
        setHistoryError(messages.length ? messages.join(" · ") : null);
        setHistoryLoading(false);
      });
    return () => { mounted = false; };
  }, [historyRound]);

  useEffect(() => {
    if (!token) return;
    let current = true;
    const { managed, combined } = fetchFloodAreaStatistics(token);
    function track<T>(request: Promise<T>, setResult: (result: StatisticsLoad<T>) => void) {
      void request.then(
        (data) => { if (current) setResult({ key: statisticsKey, data, error: null }); },
        (cause: unknown) => {
          if (current) setResult({
            key: statisticsKey,
            data: null,
            error: cause instanceof Error ? cause.message : "Không tải được số liệu.",
          });
        },
      );
    }
    track(managed, setAdminStats);
    track(combined, setSystemStats);
    return () => { current = false; };
  }, [statisticsKey, token]);

  const refreshHistory = () => {
    setHistoryError(null);
    setHistoryLoading(true);
    setHistoryRound((round) => round + 1);
  };

  const messageOf = (error: unknown) => error instanceof Error ? error.message : "Yêu cầu API thất bại.";
  const statusOf = (error: unknown) =>
    error && typeof error === "object" && "status" in error ? Number(error.status) : undefined;

  const list = useMemo(() => areas ?? [], [areas]);

  const referencePoints = useMemo(
    () => historicalPoints.map((pt) => ({
      latitude: pt.geometry.coordinates[1],
      longitude: pt.geometry.coordinates[0],
    })),
    [historicalPoints],
  );

  const filteredAreas = useMemo(() => {
    const q = search.trim().toLowerCase();
    return list.filter((a) =>
      (q === "" || a.name.toLowerCase().includes(q) || a.id.toLowerCase().includes(q) ||
        formatAreaId(a.id).toLowerCase().includes(q)) &&
      (typeFilter === "all" || (typeFilter === "unclassified" ? a.areaType === null : a.areaType === typeFilter))
    );
  }, [list, search, typeFilter]);

  const filteredHistory = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (historicalAreas ?? []).filter((area) =>
      (q === "" || area.name.toLowerCase().includes(q) || area.id.toLowerCase().includes(q)) &&
      (typeFilter === "all" || typeFilter === "history")
    );
  }, [historicalAreas, search, typeFilter]);

  const totalRows = filteredAreas.length + filteredHistory.length;
  const kpi = (count: number | undefined) => count?.toLocaleString("vi-VN") ?? "—";

  const closeDialog = () => {
    if (busy) return;
    setDialog(null);
    setDialogError(null);
    setTimeoutUncertain(false);
    setUncertainName(null);
  };

  const submitForm = async (input: FloodAreaInput) => {
    if (busy || timeoutUncertain || (dialog?.kind !== "form" && dialog?.kind !== "history-form")) return;
    setBusy(true);
    setDialogError(null);
    const target = dialog.area;
    if (dialog.kind === "history-form" && target) {
      try {
        const updated = await updateHistoricalArea(target.id, input);
        setHistoricalAreas((previous) => previous?.map((area) => area.id === target.id ? updated : area) ?? null);
        setBusy(false);
        setDialog(null);
        setNotice(`Đã cập nhật vùng lịch sử ${target.id}; đang tải lại danh sách và các lớp bản đồ.`);
        refresh();
        refreshHistory();
      } catch (err: unknown) {
        setBusy(false);
        setDialogError(messageOf(err));
        setTimeoutUncertain(statusOf(err) === 504);
        setUncertainName(input.name);
      }
      return;
    }
    const result = target ? await update(target.id, input) : await create(input);
    setBusy(false);
    if (!result.ok) {
      setDialogError(result.error ?? "Lưu thất bại.");
      setTimeoutUncertain(result.status === 504);
      setUncertainName(input.name);
      return;
    }
    setDialog(null);
    setNotice(target ? "Đã cập nhật vùng." : "Đã tạo vùng mới.");
  };

  const confirmDelete = async () => {
    if (busy || timeoutUncertain || !dialog || (dialog.kind !== "delete" && dialog.kind !== "history-delete")) return;
    setBusy(true);
    setDialogError(null);
    if (dialog.kind === "history-delete") {
      const id = dialog.area.id;
      try {
        await deleteHistoricalArea(id);
        setHistoricalAreas((previous) => previous?.filter((area) => area.id !== id) ?? null);
        setBusy(false);
        setDialog(null);
        setNotice(`Đã xóa mềm ${id}; đang cập nhật danh sách và bản đồ.`);
        refresh();
        refreshHistory();
      } catch (err: unknown) {
        setBusy(false);
        setDialogError(messageOf(err));
        if (statusOf(err) === 504) setTimeoutUncertain(true);
      }
      return;
    }
    const result = await remove(dialog.area.id);
    setBusy(false);
    if (!result.ok) {
      setDialogError(result.error ?? "Xóa thất bại.");
      return;
    }
    setDialog(null);
    setNotice("Đã xóa vùng.");
  };

  const openCreate = () => {
    setTimeoutUncertain(false);
    setDialogError(null);
    setDialog({ kind: "form", area: null });
  };

  const openEdit = (area: FloodAreaItem) => {
    setTimeoutUncertain(false);
    setDialogError(null);
    setDialog({ kind: "form", area });
  };

  const openDelete = (area: FloodAreaItem) => {
    setTimeoutUncertain(false);
    setDialogError(null);
    setDialog({ kind: "delete", area });
  };

  const openHistoricalEdit = async (id: string) => {
    if (busy || openingHistoricalId) return;
    setOpeningHistoricalId(id);
    setHistoryError(null);
    try {
      const detail = await getHistoricalArea(id);
      setTimeoutUncertain(false);
      setDialogError(null);
      setDialog({ kind: "history-form", area: detail });
    } catch (err: unknown) {
      setHistoryError(`Không thể mở HIST ${id}: ${messageOf(err)}. Dữ liệu cũ vẫn được giữ.`);
    } finally {
      setOpeningHistoricalId(null);
    }
  };

  const openHistoricalDelete = (area: HistoricalFloodArea) => {
    setTimeoutUncertain(false);
    setDialogError(null);
    setDialog({ kind: "history-delete", area });
  };


  const verifyAfterTimeout = () => {
    setDialog(null);
    setDialogError(null);
    setTimeoutUncertain(false);
    setSearch("");
    setTypeFilter("all");
    setNotice(`Đang đọc lại dữ liệu để kiểm tra vùng “${uncertainName ?? "đã lưu"}”. Hãy đối chiếu danh sách và nguồn; không tự gửi lại yêu cầu lưu.`);
    refresh();
    refreshHistory();
  };

  return (
    <AppShell
      nav={ADMIN_NAV}
      brandSub="Quản trị hệ thống"
      roleLabel="QUẢN TRỊ VIÊN"
      accent="water"
      header={<AdminHeader title="Quản lý vùng ngập và vùng trũng" />}
    >
      <div className="space-y-5 p-4 sm:p-6">
        {isMock && (
          <div
            role="note"
            className="flex items-center gap-2 rounded-xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm text-warn"
          >
            <MockTag />
            <span>DỮ LIỆU MÔ PHỎNG / TEST ONLY (CCF-124).</span>
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="flex items-center justify-between rounded-xl border border-safe/40 bg-safe/10 px-4 py-3 text-sm text-safe"
          >
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice(null)} className="text-xs underline">
              Đóng
            </button>
          </div>
        )}

        <section className="space-y-3" aria-labelledby="system-area-stats">
          <h2 id="system-area-stats" className="text-lg font-semibold">Thống kê toàn hệ thống</h2>
          {!systemResult && <p role="status" className="text-sm text-muted">Đang tải thống kê toàn hệ thống…</p>}
          {systemResult?.error && <p role="alert" className={BANNER_WARN}>Không tải đủ thống kê toàn hệ thống: {systemResult.error}</p>}
          <FloodAreaTotals data={systemResult?.data ?? null} />
        </section>
        <section className="space-y-3" aria-labelledby="admin-area-stats">
          <h2 id="admin-area-stats" className="text-lg font-semibold">Thống kê vùng Admin</h2>
          <p className="text-sm text-muted">Phân loại theo dữ liệu vùng Admin, không gồm lớp lịch sử và radar.</p>
          {!adminResult && <p role="status" className="text-sm text-muted">Đang tải thống kê vùng Admin…</p>}
          {adminResult?.error && <p role="alert" className={BANNER_WARN}>Không tải được thống kê vùng Admin: {adminResult.error}</p>}
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard label="Tổng vùng Admin" icon="flood" tone="water" value={kpi(adminResult?.data?.total)} />
            <KpiCard label="Vùng ngập Admin" icon="flood" tone="water" value={kpi(adminResult?.data?.flood)} />
            <KpiCard label="Vùng trũng Admin" icon="flood" tone="water" value={kpi(adminResult?.data?.lowLying)} />
            <KpiCard label="Chưa phân loại" icon="alert" tone="warn" value={kpi(adminResult?.data?.unclassified)} />
          </div>
        </section>
        {list.some((a) => a.areaType === null) && (
          <div role="note" className={BANNER_WARN}>
            Có vùng chưa phân loại. Bấm Sửa để chọn Vùng ngập hoặc Vùng trũng; hệ thống không tự chuyển loại.
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <input
            aria-label="Tìm vùng ngập"
            placeholder="Tìm theo tên hoặc ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`${SELECT} min-w-56 flex-1`}
          />
          <select aria-label="Lọc theo loại vùng" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as AreaType | "all" | "unclassified" | "history")} className={SELECT}>
            <option value="all">Tất cả loại vùng và điểm lịch sử</option>
            {AREA_TYPES.map((type) => <option key={type} value={type}>{AREA_TYPE_LABEL[type]}</option>)}
            <option value="unclassified">Chưa phân loại</option>
            <option value="history">Vùng ngập lịch sử</option>
          </select>
          <button type="button" onClick={() => { refresh(); refreshHistory(); }}
            className="rounded-lg border border-border px-4 py-2 text-sm hover:border-water/50">
            Làm mới danh sách và thống kê
          </button>
          <button
            type="button"
            disabled={areas === null}
            title={areas === null ? "Cần tải được danh sách vùng ngập trước khi thêm mới." : undefined}
            onClick={openCreate}
            className="rounded-lg bg-water px-4 py-2 text-sm font-semibold text-bg hover:brightness-110 disabled:opacity-50"
          >
            + Thêm vùng
          </button>
        </div>

        {                                                                                                               }
        {error && (
          <div role="alert" className={BANNER_WARN}>
            <span>
              {areas === null
                ? `Không tải được danh sách vùng ngập: ${error} Nếu là lỗi 401/403, hãy đăng xuất và đăng nhập lại bằng tài khoản quản trị rồi thử lại.`
                : `Không cập nhật được dữ liệu mới: ${error} Đang hiển thị dữ liệu đã tải trước đó.`}
            </span>
            <button type="button" onClick={refresh} className={BTN_RETRY}>
              Thử lại
            </button>
          </div>
        )}

        {historyError && (
          <div role="alert" className={BANNER_WARN}>
            <span>{historyError}</span>
            <button type="button" onClick={refreshHistory} className={BTN_RETRY}>
              Thử lại
            </button>
          </div>
        )}

        <Panel title="Danh sách vùng ngập" icon="flood" mock={isMock}>

          {loading && (
            <p className="py-4 text-center text-sm text-muted">
              Đang tải danh sách vùng ngập...
            </p>
          )}
          {historyLoading && (
            <p className="py-4 text-center text-sm text-muted">
              Đang đồng bộ danh sách HIST và lớp điểm/đa giác lịch sử...
            </p>
          )}

          {!loading && !historyLoading && areas !== null && historicalAreas !== null && totalRows === 0 && (
            <p className="py-8 text-center text-sm text-muted">
              Không có vùng ngập hoặc điểm ngập nào phù hợp.
            </p>
          )}

          {totalRows > 0 && (
            <div className="max-h-[32rem] overflow-auto">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead className="sticky top-0 bg-card font-mono text-[11px] uppercase tracking-wider text-muted">
                  <tr>
                    <th className="pb-2 pr-3">ID</th>
                    <th className="pb-2 pr-3">Tên vùng</th>
                    <th className="pb-2 pr-3">Loại vùng</th>
                    <th className="pb-2 pr-3">Nguồn dữ liệu</th>
                    <th className="pb-2 pr-3">Điểm / Tọa độ</th>
                    <th className="pb-2" />
                  </tr>
                </thead>
                <tbody>
                  {filteredAreas.map((a) => (
                    <tr key={`area-${a.id}`} className="border-t border-border">
                      <td
                        title={a.id}
                        className="whitespace-nowrap py-2.5 pr-3 font-mono text-xs text-muted"
                      >
                        {formatAreaId(a.id)}
                      </td>
                      <td className="py-2.5 pr-3 font-medium">{a.name}</td>
                      <td className="py-2.5 pr-3">{a.areaType === null ? "Chưa phân loại" : AREA_TYPE_LABEL[a.areaType]}</td>
                      <td className="max-w-56 break-words py-2.5 pr-3 text-xs text-muted">{a.source}</td>
                      <td className="whitespace-nowrap py-2.5 pr-3 font-mono text-xs">
                        {a.geometry.points.length} điểm
                      </td>
                      <td className="whitespace-nowrap py-2.5 text-right">
                        <div className="flex justify-end gap-2">
                          <button type="button" onClick={() => openEdit(a)} className={BTN_SMALL}>
                            Sửa
                          </button>
                          <button type="button" onClick={() => openDelete(a)} className={BTN_DANGER}>
                            Xóa
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}

                  {filteredHistory.map((area) => (
                    <tr key={`hist-${area.id}`} className="border-t border-border">
                      <td className="whitespace-nowrap py-2.5 pr-3 font-mono text-xs text-water">{area.id}</td>
                      <td className="py-2.5 pr-3 font-medium">{area.name}</td>
                      <td className="py-2.5 pr-3">Vùng ngập lịch sử</td>
                      <td className="max-w-56 break-words py-2.5 pr-3 text-xs text-muted">{area.source ?? "Chưa có nguồn"}</td>
                      <td className="whitespace-nowrap py-2.5 pr-3 font-mono text-xs text-muted">
                        {area.geometry ? `${area.geometry.points.length} điểm` : `${area.referencePoint.latitude.toFixed(5)}, ${area.referencePoint.longitude.toFixed(5)}`}
                      </td>
                      <td className="whitespace-nowrap py-2.5 text-right">
                        <div className="flex justify-end gap-2">
                          <button type="button" disabled={Boolean(openingHistoricalId)} onClick={() => void openHistoricalEdit(area.id)} className={BTN_SMALL}>
                            {openingHistoricalId === area.id ? "Đang mở..." : "Sửa"}
                          </button>
                          <button type="button" onClick={() => openHistoricalDelete(area)} className={BTN_DANGER}>Xóa</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>

      {(dialog?.kind === "form" || dialog?.kind === "history-form") && (
        <AreaFormModal
          key={dialog.area?.id ?? "new"}
          area={dialog.area}
          busy={busy}
          serverError={dialogError}
          onSubmit={submitForm}
          onClose={closeDialog}
          onVerifyTimeout={verifyAfterTimeout}
          timeoutUncertain={timeoutUncertain}
          referencePoints={referencePoints}
          referencePoint={dialog.kind === "history-form" ? dialog.area.referencePoint : undefined}
        />
      )}

      {(dialog?.kind === "delete" || dialog?.kind === "history-delete") && (
        <ConfirmDialog
          title={dialog.kind === "history-delete" ? "Xóa điểm/vùng ngập lịch sử?" : "Xóa vùng?"}
          confirmLabel="Xóa vùng"
          tone="danger"
          busy={busy}
          error={dialogError}
          onConfirm={confirmDelete}
          onCancel={closeDialog}
        >
          <p>Bạn sắp xóa &ldquo;{dialog.area.name}&rdquo; (ID: {dialog.area.id}). Thao tác này không thể hoàn tác trên giao diện.</p>
          {dialog.kind === "history-delete" && <p className="mt-2 text-xs text-warn">Xóa mềm sẽ loại ID này khỏi danh sách và khỏi cả điểm lẫn đa giác lịch sử. Dữ liệu gốc không bị chỉnh sửa trực tiếp.</p>}

        </ConfirmDialog>
      )}
    </AppShell>
  );
}
