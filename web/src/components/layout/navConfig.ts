import type { IconName } from "../ui/Icon";

export interface NavItem {
  label: string;
  icon: IconName;

  to?: string;
}


export const ADMIN_NAV: NavItem[] = [
  { label: "Tổng quan", icon: "dashboard", to: "/admin/dashboard" },
  { label: "Bản đồ trực quan", icon: "map", to: "/admin/historical-map" },
  { label: "Theo dõi SOS", icon: "sos", to: "/admin/sos" },
  { label: "Quản lý cảnh báo lũ", icon: "alert", to: "/admin/flood-warnings" },
  { label: "Quản lý vùng ngập", icon: "flood", to: "/admin/flood-areas" },
  { label: "Quản lý điểm an toàn", icon: "shield", to: "/admin/safe-locations" },
  { label: "Quản lý người dùng", icon: "users", to: "/admin/users" },
  { label: "Quản lý nhân viên cứu hộ", icon: "staff", to: "/admin/rescue-staff" },
  { label: "Báo cáo", icon: "report", to: "/admin/reports" },
  { label: "Cài đặt hệ thống", icon: "settings", to: "/admin/settings" },
];


export const RESCUE_NAV: NavItem[] = [
  { label: "Tổng quan cứu hộ", icon: "dashboard", to: "/rescue/dashboard" },
  { label: "Bản đồ trực quan", icon: "map", to: "/map" },
  { label: "Yêu cầu SOS", icon: "sos", to: "/rescue/sos" },
  { label: "Cảnh báo mưa lớn", icon: "alert", to: "/rescue/flood-warnings" },
  { label: "Điểm tránh trú an toàn", icon: "shield", to: "/rescue/safe-locations" },
  { label: "Lịch sử cứu hộ", icon: "history", to: "/rescue/history" },
];
