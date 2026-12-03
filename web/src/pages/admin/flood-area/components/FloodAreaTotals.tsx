import { KpiCard } from "../../components/KpiCard";
import type { FloodAreaStatistics } from "../floodAreaStatistics";

export function FloodAreaTotals({ data }: { data: FloodAreaStatistics | null }) {
  const value = (count: number | undefined) => count?.toLocaleString("vi-VN") ?? "—";

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">
        Tổng số bản ghi theo nguồn, gồm đa giác lịch sử, vùng phân tích radar và vùng Admin.
        Các lớp có thể chồng lấn về địa lý.
      </p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Tổng dữ liệu vùng" value={value(data?.total)} icon="dashboard" tone="water" />
        <KpiCard label="Đa giác lịch sử" value={value(data?.historicalPolygons)} icon="history" tone="warn"
          sub="Lớp đa giác lịch sử đã công bố" />
        <KpiCard label="Vùng phân tích radar" value={value(data?.radarAreas)} icon="map" tone="water" />
        <KpiCard label="Tổng vùng Admin" value={value(data?.managed.total)} icon="flood" tone="text"
          sub="Gồm cả vùng chưa phân loại" />
      </div>
    </div>
  );
}
