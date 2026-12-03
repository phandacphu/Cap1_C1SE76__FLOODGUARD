import { KpiCard } from "../../components/KpiCard";
import type { FloodAreaStatistics } from "../floodAreaStatistics";

export function FloodAreaTotals({ data, showDescription = true }: {
  data: FloodAreaStatistics | null;
  showDescription?: boolean;
}) {
  const value = (count: number | undefined) => count?.toLocaleString("vi-VN") ?? "—";

  return (
    <div className="space-y-3">
      {showDescription && <p className="text-sm text-muted">
        Vùng ngập gồm đa giác lịch sử và vùng ngập Admin. Vùng trũng gồm vùng phân tích radar và vùng trũng Admin.
        Tổng vùng không bao gồm vùng Admin chưa phân loại. Các lớp có thể chồng lấn về địa lý.
      </p>}
      <div className="grid gap-3 sm:grid-cols-3">
        <KpiCard label="Tổng vùng" value={value(data?.total)} icon="dashboard" tone="water" />
        <KpiCard label="Vùng ngập" value={value(data?.flood)} icon="flood" tone="warn" />
        <KpiCard label="Vùng trũng" value={value(data?.lowLying)} icon="map" tone="water" />
      </div>
    </div>
  );
}
