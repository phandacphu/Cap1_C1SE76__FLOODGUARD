

import { useMemo, useState } from "react";
import { AdminHeader } from "../../../components/layout/AdminHeader";
import { AppShell } from "../../../components/layout/AppShell";
import { ADMIN_NAV } from "../../../components/layout/navConfig";
import { useAuth } from "../../../context/AuthContext";
import { USER_ROLES, type User, type UserPatch, type UserRole } from "./userApi";
import { useUserManagement } from "./useUserManagement";

const ROLE_LABEL: Record<UserRole, string> = {
  resident: "Cư dân",
  rescue: "Nhân viên cứu hộ",
  admin: "Quản trị viên",
};

function isUserRole(role: string | null): role is UserRole {
  return role !== null && (USER_ROLES as string[]).includes(role);
}


function roleText(role: string | null): string {
  if (isUserRole(role)) return ROLE_LABEL[role];
  return role === "rescue_staff" ? "Nhân viên cứu hộ" : "Vai trò chưa xác định";
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour12: false,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function UserManagementScreen() {
  const { user: currentUser } = useAuth();
  const { users, error, loading, refresh, update } = useUserManagement();

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [editRole, setEditRole] = useState<string>("");
  const [editIsActive, setEditIsActive] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const list = useMemo(() => users ?? [], [users]);

  const loadFailed = users === null && error !== null && !loading;

  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase();
    return list.filter((u) => {
      const matchSearch =
        term === "" ||
        (u.fullName ?? "").toLowerCase().includes(term) ||
        (u.phone ?? "").includes(term) ||
        (u.email ?? "").toLowerCase().includes(term);
      const matchRole = roleFilter === "all" || u.role === roleFilter;
      const matchStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && u.isActive) ||
        (statusFilter === "inactive" && !u.isActive);
      return matchSearch && matchRole && matchStatus;
    }).sort((a, b) => {
      const aTime = a.createdAt ? Date.parse(a.createdAt) : NaN;
      const bTime = b.createdAt ? Date.parse(b.createdAt) : NaN;
      const aValid = Number.isFinite(aTime);
      const bValid = Number.isFinite(bTime);
      if (!aValid && !bValid) return a.id.localeCompare(b.id);
      if (!aValid) return 1;
      if (!bValid) return -1;
      return bTime - aTime || a.id.localeCompare(b.id);
    });
  }, [list, search, roleFilter, statusFilter]);

  const handleEditClick = (user: User) => {
    setSelectedUser(user);
    setEditRole(user.role ?? "");
    setEditIsActive(user.isActive);
    setModalError(null);
  };

  const handleCloseModal = () => {
    if (submitting) return;
    setSelectedUser(null);
    setModalError(null);
  };

  const isSelfEditing =
    currentUser !== null && selectedUser !== null && String(currentUser.id) === String(selectedUser.id);


  const payload: UserPatch = {};
  if (selectedUser) {
    if (isUserRole(editRole) && editRole !== selectedUser.role) payload.role = editRole;
    if (editIsActive !== selectedUser.isActive) payload.isActive = editIsActive;
  }
  const hasChanges = Object.keys(payload).length > 0;

  const handleUpdateUser = async () => {
    if (!selectedUser || isSelfEditing || !hasChanges) return;
    setSubmitting(true);
    setModalError(null);
    const result = await update(selectedUser.id, payload);
    setSubmitting(false);
    if (result.ok) {
      setNotice(`Đã cập nhật tài khoản ${selectedUser.fullName ?? selectedUser.email ?? selectedUser.id}.`);
      setSelectedUser(null);
    } else {
      setModalError(result.error ?? "Cập nhật thất bại.");
    }
  };

  const kpi = (n: number) => (users === null ? "—" : String(n));

  return (
    <AppShell
      nav={ADMIN_NAV}
      brandSub="Quản trị hệ thống"
      roleLabel="QUẢN TRỊ VIÊN"
      accent="water"
      header={<AdminHeader title="Quản lý người dùng" />}
    >
      <div className="mx-auto max-w-7xl space-y-6 text-slate-200">
        {            }
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white uppercase tracking-wide">
              Quản lý người dùng toàn hệ thống
            </h1>
          </div>
          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-700 disabled:opacity-60"
          >
            {loading ? "Đang tải..." : "Làm mới"}
          </button>
        </div>

        {notice && (
          <div
            role="status"
            className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300"
          >
            <span className="min-w-0 wrap-anywhere">{notice}</span>
            <button type="button" onClick={() => setNotice(null)} className="text-xs underline">
              Đóng
            </button>
          </div>
        )}

        {                                                                                        }
        {users !== null && error && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-300"
          >
            <span>
              <strong>Không làm mới được danh sách:</strong> {error} Đang hiển thị dữ liệu tải lần trước, có thể đã cũ.
            </span>
            <button
              type="button"
              onClick={refresh}
              className="rounded border border-amber-500/40 px-3 py-1 font-mono text-xs"
            >
              Thử lại
            </button>
          </div>
        )}

        {               }
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl bg-slate-800 border border-slate-700 p-5">
            <div className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-2">Tổng người dùng</div>
            <div className="text-3xl font-bold text-white">{kpi(list.length)}</div>
          </div>
          <div className="rounded-xl bg-slate-800 border border-slate-700 p-5">
            <div className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-2">Cư dân</div>
            <div className="text-3xl font-bold text-blue-400">{kpi(list.filter((u) => u.role === "resident").length)}</div>
          </div>
          <div className="rounded-xl bg-slate-800 border border-slate-700 p-5">
            <div className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-2">Nhân viên cứu hộ</div>
            <div className="text-3xl font-bold text-amber-400">{kpi(list.filter((u) => u.role === "rescue").length)}</div>
          </div>
          <div className="rounded-xl bg-slate-800 border border-red-900/50 p-5">
            <div className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-2">Tài khoản bị khóa</div>
            <div className="text-3xl font-bold text-red-400">{kpi(list.filter((u) => !u.isActive).length)}</div>
          </div>
        </div>

        {                       }
        <div className="rounded-xl bg-slate-800 border border-slate-700 p-4 space-y-4">
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-700 pb-4">
            <button onClick={() => setRoleFilter("all")} className={`px-4 py-2 text-sm font-medium rounded-md transition ${roleFilter === "all" ? "bg-slate-600 text-white" : "text-slate-400 hover:bg-slate-700"}`}>Tất cả</button>
            <button onClick={() => setRoleFilter("resident")} className={`px-4 py-2 text-sm font-medium rounded-md transition ${roleFilter === "resident" ? "bg-blue-600 text-white" : "text-slate-400 hover:bg-slate-700"}`}>Cư dân</button>
            <button onClick={() => setRoleFilter("rescue")} className={`px-4 py-2 text-sm font-medium rounded-md transition ${roleFilter === "rescue" ? "bg-amber-600 text-white" : "text-slate-400 hover:bg-slate-700"}`}>Nhân viên cứu hộ</button>
            <button onClick={() => setRoleFilter("admin")} className={`px-4 py-2 text-sm font-medium rounded-md transition ${roleFilter === "admin" ? "bg-purple-600 text-white" : "text-slate-400 hover:bg-slate-700"}`}>Quản trị viên</button>
          </div>

          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative min-w-0 flex-1">
              <input
                type="text"
                placeholder="Tìm theo họ tên, số điện thoại, email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-lg bg-slate-900 border border-slate-700 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>
            <select
              aria-label="Lọc trạng thái tài khoản"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full min-w-0 rounded-lg bg-slate-900 border border-slate-700 py-2.5 pl-4 pr-9 text-base text-white focus:outline-none focus:border-blue-500 sm:w-56"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="active">Đang hoạt động</option>
              <option value="inactive">Đã khóa</option>
            </select>
          </div>
        </div>

        {                                         }
        <div className="min-w-0 overflow-hidden rounded-xl border border-slate-700 bg-slate-800">
          {users === null && !loadFailed ? (
            <div className="px-6 py-16 text-center text-slate-400 font-mono animate-pulse">
              Đang tải danh sách người dùng…
            </div>
          ) : loadFailed ? (
            <div role="alert" className="px-6 py-12 text-center text-red-400 space-y-2">
              <p className="font-semibold">Không tải được danh sách người dùng</p>
              <p className="text-sm bg-red-500/10 border border-red-500/20 p-3 rounded max-w-md mx-auto">{error}</p>
              <p className="text-xs text-slate-400">Đây là lỗi tải dữ liệu, không có nghĩa là hệ thống chưa có người dùng.</p>
              <button onClick={refresh} className="mt-2 px-4 py-1.5 bg-slate-700 hover:bg-slate-600 rounded text-xs text-white">Thử lại</button>
            </div>
          ) : (
            <div className="overflow-x-auto overscroll-x-contain" tabIndex={0} role="region" aria-label="Bảng người dùng">
              <table className="w-full min-w-[56rem] table-fixed text-left text-sm">
                <thead className="bg-slate-900/50 text-xs font-mono uppercase text-slate-400">
                  <tr>
                    <th className="w-[22%] px-3 py-3 font-medium">Họ tên & Tài khoản</th>
                    <th className="w-[12%] px-3 py-3 font-medium">Vai trò</th>
                    <th className="w-[12%] px-3 py-3 font-medium">Trạng thái tài khoản</th>
                    <th className="w-[27%] px-3 py-3 font-medium">Liên hệ</th>
                    <th className="w-[15%] px-3 py-3 font-medium">Ngày tạo</th>
                    <th className="w-[12%] px-3 py-3 font-medium text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700/50">
                  {list.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-12 text-center text-slate-400">
                        Hệ thống chưa có người dùng nào.
                      </td>
                    </tr>
                  ) : filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-12 text-center text-slate-400">
                        Không tìm thấy dữ liệu người dùng phù hợp.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-700/30 transition">
                        <td className="px-3 py-3 align-top">
                          <div className="wrap-anywhere font-semibold text-white">{u.fullName || "Chưa cập nhật tên"}</div>
                          <div className="wrap-anywhere font-mono text-xs text-slate-500">ID: {u.id}</div>
                        </td>
                        <td className="px-3 py-3 align-top">
                          <span className={`inline-flex max-w-full wrap-anywhere rounded px-1.5 py-0.5 text-xs font-medium
                            ${u.role === "admin" ? "bg-purple-500/20 text-purple-400" :
                              u.role === "rescue" ? "bg-amber-500/20 text-amber-400" :
                              u.role === "resident" ? "bg-blue-500/20 text-blue-400" :
                              "bg-slate-500/20 text-slate-400"}`}>
                            {roleText(u.role)}
                          </span>
                        </td>
                        <td className="px-3 py-3 align-top">
                          <span className={`inline-flex max-w-full items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium
                            ${u.isActive ? "bg-emerald-500/10 text-emerald-400" : "bg-red-500/10 text-red-400"}`}>
                            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${u.isActive ? "bg-emerald-500" : "bg-red-500"}`}></span>
                            {u.isActive ? "Đang hoạt động" : "Đã khóa"}
                          </span>
                        </td>
                        <td className="px-3 py-3 align-top">
                          <div className="break-words text-slate-300">{u.phone || "Chưa cập nhật SĐT"}</div>
                          <div className="wrap-anywhere text-xs text-slate-500">{u.email || "Chưa cập nhật Email"}</div>
                        </td>
                        <td className="px-3 py-3 align-top text-xs leading-5 text-slate-300">{formatDate(u.createdAt)}</td>
                        <td className="px-3 py-3 text-right align-top">
                          <button
                            onClick={() => handleEditClick(u)}
                            className="max-w-full rounded bg-slate-700 px-2 py-1.5 text-xs font-medium text-white transition hover:bg-slate-600"
                          >
                            Xem / Sửa
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {                      }
        {selectedUser && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-3 sm:p-6">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="user-edit-title"
              className="flex max-h-[calc(100dvh-1.5rem)] w-full min-w-0 max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-800 shadow-2xl sm:max-h-[calc(100dvh-3rem)]"
            >
              <header className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-700 bg-slate-900/50 px-4 py-3 sm:px-6">
                <h3 id="user-edit-title" className="text-lg font-semibold text-white">Chỉnh sửa tài khoản</h3>
                <button type="button" onClick={handleCloseModal} disabled={submitting} className="min-h-11 shrink-0 rounded-lg border border-slate-700 px-3 text-sm text-slate-300 hover:text-white disabled:opacity-50">Đóng</button>
              </header>
              <div className="min-h-0 min-w-0 space-y-4 overflow-y-auto overscroll-y-contain wrap-anywhere p-4 sm:px-6">
                <div>
                  <p className="text-xs text-slate-400">Họ và tên</p>
                  <p className="mt-1 text-sm font-medium text-white">{selectedUser.fullName || "Chưa cập nhật tên"}</p>
                </div>
                <div className="grid gap-4 text-xs text-slate-400 sm:grid-cols-2">
                  <div>
                    <p>Email</p>
                    <p className="mt-1 wrap-anywhere text-sm text-slate-300">{selectedUser.email || "—"}</p>
                  </div>
                  <div>
                    <p>Số điện thoại</p>
                    <p className="mt-1 text-sm text-slate-300">{selectedUser.phone || "—"}</p>
                  </div>
                  <div>
                    <p>Ngày tạo</p>
                    <p className="mt-1 text-sm text-slate-300">{formatDate(selectedUser.createdAt)}</p>
                  </div>
                  <div>
                    <p>Cập nhật lần cuối</p>
                    <p className="mt-1 text-sm text-slate-300">{formatDate(selectedUser.updatedAt)}</p>
                  </div>
                </div>
                <div className="grid gap-4">
                  <div>
                    <label htmlFor="edit-role" className="block text-xs font-mono text-slate-400 mb-1">Vai trò</label>
                    <select
                      id="edit-role"
                      value={isUserRole(editRole) ? editRole : ""}
                      disabled={isSelfEditing || submitting}
                      onChange={(e) => setEditRole(e.target.value)}
                      className="w-full min-w-0 rounded-lg border border-slate-700 bg-slate-900 py-2.5 pl-3 pr-9 text-base text-white outline-none focus:border-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {!isUserRole(selectedUser.role) && (
                        <option value="">{selectedUser.role ? `${roleText(selectedUser.role)} (hiện tại)` : "Chưa xác định"}</option>
                      )}
                      <option value="resident">{ROLE_LABEL.resident}</option>
                      <option value="rescue">{ROLE_LABEL.rescue}</option>
                      <option value="admin">{ROLE_LABEL.admin}</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="edit-active" className="block text-xs font-mono text-slate-400 mb-1">Trạng thái tài khoản</label>
                    <select
                      id="edit-active"
                      value={editIsActive ? "true" : "false"}
                      disabled={isSelfEditing || submitting}
                      onChange={(e) => setEditIsActive(e.target.value === "true")}
                      className="w-full min-w-0 rounded-lg border border-slate-700 bg-slate-900 py-2.5 pl-3 pr-9 text-base text-white outline-none focus:border-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <option value="true">Đang hoạt động</option>
                      <option value="false">Đã khóa</option>
                    </select>
                  </div>
                </div>

                {isSelfEditing && (
                  <div className="bg-red-500/10 border border-red-500/30 rounded p-3 text-xs text-red-400">
                    <strong>Bảo mật hệ thống:</strong> Đây là tài khoản quản trị viên bạn đang sử dụng để đăng nhập. Bạn không thể tự thay đổi vai trò hoặc tự khóa tài khoản của chính mình.
                  </div>
                )}


                {modalError && (
                  <div role="alert" className="bg-red-500/10 border border-red-500/30 rounded p-3 text-xs text-red-300">
                    <strong>Cập nhật thất bại:</strong> {modalError}
                  </div>
                )}
              </div>
              <footer className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-slate-700 bg-slate-900/50 px-4 py-3 sm:px-6">
                <button onClick={handleCloseModal} disabled={submitting} className="min-h-11 rounded-lg px-4 py-2 text-sm font-medium text-slate-300 bg-slate-800 border border-slate-700 hover:bg-slate-700">Hủy</button>
                <button
                  onClick={() => {
                    if (window.confirm("Bạn có chắc chắn muốn cập nhật thông tin tài khoản này không?")) {
                      void handleUpdateUser();
                    }
                  }}
                  disabled={submitting || isSelfEditing || !hasChanges}
                  className="min-h-11 rounded-lg px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 transition disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting ? "Đang lưu..." : "Xác nhận cập nhật"}
                </button>
              </footer>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
