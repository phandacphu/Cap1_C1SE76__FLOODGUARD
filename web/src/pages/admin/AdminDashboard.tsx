import { useMemo } from "react";
import { AdminHeader } from "../../components/layout/AdminHeader";
import { AppShell } from "../../components/layout/AppShell";
import { ADMIN_NAV } from "../../components/layout/navConfig";
import { Icon } from "../../components/ui/Icon";
import { useAuth } from "../../context/AuthContext";
import { ActiveAlertsPanel } from "./components/ActiveAlertsPanel";
import { InfraPanel } from "./components/InfraPanel";
import { KpiCard } from "./components/KpiCard";
import { Panel } from "./components/Panel";
import { SosDashboardPanel } from "./sos/SosDashboardPanel";
import { formatDashboardSosCount } from "./sos/sosFormat";
import { formatNumber } from "./adminStats";
import { useAdminOverview } from "./useAdminOverview";

const DAY_MS = 86_400_000;


export function AdminDashboard() {
  const { token, logout } = useAuth();
  const { overview, loading, refresh } = useAdminOverview(token, logout);

  const view = useMemo(() => {
    if (!overview) return null;
    const now = overview.updatedAt;
    const alerts = overview.alerts.ok ? overview.alerts.data : null;
    const areas = overview.areas.ok ? overview.areas.data : [];
    const safeLocationCount = overview.safeLocations.ok ? overview.safeLocations.data.length : null;
    const sos = overview.sos.ok ? overview.sos.data : null;
    const users = overview.users.ok ? overview.users.data : null;


    const staff = users ? users.filter((u) => u.role === "rescue") : null;
    const weekAgo = now.getTime() - 7 * DAY_MS;

    return {
      now,
      alerts,
      areaNames: new Map(areas.map((a) => [a.id, a.name])),
      floodAreas: areas.filter((a) => a.areaType === "flood"),
      lowLyingAreas: areas.filter((a) => a.areaType === "low_lying"),
      unclassifiedAreas: areas.filter((a) => a.areaType !== "flood" && a.areaType !== "low_lying"),
      safeLocationCount,
      sos,
      users,
      activeUsers: users ? users.filter((u) => u.isActive).length : null,
      newUsersThisWeek: users
        ? users.filter((u) => new Date(u.createdAt).getTime() >= weekAgo).length
        : null,
      staff,
      activeStaff: staff ? staff.filter((u) => u.isActive).length : null,
    };
  }, [overview]);

  const sosMock = view?.sos?.source === "mock";

  return (
    <AppShell
      nav={ADMIN_NAV}
      brandSub="Quản trị hệ thống"
      brandTag="ADMIN"
      roleLabel="QUẢN TRỊ VIÊN"
      accent="water"
      header={<AdminHeader alertCount={view?.alerts?.length} />}
    >
      <div className="mx-auto max-w-[1500px] space-y-5">
        {               }
        <section className="relative flex flex-col items-center gap-4 rounded-2xl border border-border bg-card/80 p-5">
          <div className="w-full min-w-0 text-center">
            <h1 className="text-2xl font-bold uppercase leading-tight tracking-wide">
              Tổng quan hệ thống điều hành &amp; giám sát
            </h1>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
              {sosMock && (
                <span className="rounded bg-warn/15 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-warn">
                  DỮ LIỆU SOS MÔ PHỎNG
                </span>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={refresh}
              disabled={loading}
              className="flex items-center gap-2 rounded-lg border border-border bg-bg/60 px-3 py-2 text-sm transition hover:border-water/50 disabled:opacity-60"
            >
              <Icon name="refresh" className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              {loading ? "Đang tải..." : "Làm mới"}
            </button>
          </div>
        </section>

        {!overview && (
          <p role="status" className="rounded-xl border border-border bg-card/60 p-4 text-center text-sm text-muted">
            Đang tải dữ liệu... Server demo có thể mất khoảng 1 phút để khởi động.
          </p>
        )}

        {view && (
          <>
            {             }
            <section aria-label="Chỉ số chính" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <KpiCard
                label="Tổng SOS toàn hệ thống"
                icon="sos"
                tone="text"
                value={formatDashboardSosCount(view.sos?.total)}
                mock={sosMock}
                sub={view.sos ? "Từ thống kê tổng hợp SOS" : "Chưa tải được thống kê SOS"}
                footerLabel="SOS đang hoạt động"
                footerValue={formatDashboardSosCount(view.sos?.active)}
              />
              <KpiCard
                label="Cảnh báo đang bật"
                icon="alert"
                tone="sos"
                value={view.alerts === null ? "—" : String(view.alerts.length).padStart(2, "0")}
                sub={view.alerts === null ? "Chưa xác định — tải API cảnh báo thất bại" : view.alerts.length > 0 ? "Bản tin cảnh báo đang bật" : "Không có cảnh báo đang bật"}
                footerLabel="Phạm vi"
                footerValue="Tất cả vùng công bố"
              />
              <KpiCard
                label="Vùng ngập trong danh sách hệ thống"
                icon="flood"
                tone="water"
                value={String(view.floodAreas.length).padStart(2, "0")}
                sub={`${view.lowLyingAreas.length} vùng trũng · ${view.unclassifiedAreas.length} chưa phân loại`}
                footerLabel="Tổng số vùng"
                footerValue={`${view.areaNames.size} vùng`}
              />
              <KpiCard
                label="Điểm an toàn trong danh sách quản lý"
                icon="shield"
                tone="safe"
                value={view.safeLocationCount !== null ? String(view.safeLocationCount).padStart(2, "0") : "—"}
                sub={view.safeLocationCount !== null ? "Từ danh sách điểm an toàn dành cho quản trị viên" : "Chưa thể tải danh sách điểm an toàn"}
              />
              <KpiCard
                label="Tài khoản người dùng đang bật"
                icon="users"
                tone="text"
                value={view.activeUsers !== null ? formatNumber(view.activeUsers) : "—"}
                sub={
                  view.newUsersThisWeek !== null
                    ? `+${view.newUsersThisWeek} tài khoản tạo trong 7 ngày qua`
                    : "Chưa tải được danh sách"
                }
              />
              <KpiCard
                label="Tài khoản cứu hộ đang bật"
                icon="staff"
                tone="safe"
                value={
                  view.activeStaff !== null && view.staff
                    ? `${view.activeStaff} / ${view.staff.length}`
                    : "—"
                }
                sub={
                  view.activeStaff !== null && view.staff && view.staff.length > 0
                    ? `${Math.round((view.activeStaff / view.staff.length) * 100)}% tài khoản đang bật`
                    : "Chưa tải được danh sách"
                }
              />
            </section>

            {                }
            <section className="grid gap-4 items-start xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
              <SosDashboardPanel summary={view.sos} loading={loading} retry={refresh}
                errorStatus={overview && !overview.sos.ok ? overview.sos.status : null} />

              <Panel
                title="Phạm vi cảnh báo lũ"
                subtitle="Áp dụng cho toàn bộ vùng hệ thống đang công bố"
                tag={
                  <span className="rounded bg-sos/15 px-2 py-1 font-mono text-[10px] text-sos">
                    TOÀN HỆ THỐNG
                  </span>
                }
              >
                <p className="p-4 text-sm text-muted">Bản tin cảnh báo không liên kết một vùng riêng hoặc mức độ. Xem danh sách và lịch sử tại <a className="text-water underline" href="/admin/flood-warnings">Quản lý cảnh báo lũ</a>.</p>
              </Panel>
            </section>

            {                }
            <section className="grid gap-4 items-start xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
              <Panel
                title={`Cảnh báo đang bật (${view.alerts === null ? "—" : String(view.alerts.length).padStart(2, "0")})`}
                icon="alert"
              >
                {view.alerts === null ? <p role="alert" className="py-6 text-sm text-warn">Chưa thể tải cảnh báo lũ. Số lượng chưa xác định, vui lòng làm mới để thử lại.</p> : <ActiveAlertsPanel alerts={view.alerts} />}
              </Panel>

              <Panel title="Trạng thái kết nối API" icon="server">
                <InfraPanel apiLatencyMs={overview?.apiLatencyMs ?? null} />
              </Panel>
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
