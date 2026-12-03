import { apiGet } from "../../../api/http";
import { fetchHistoricalAreas, fetchHistoricalRadar } from "./historicalMapService";

export interface ManagedAreaSummary {
  total: number;
  flood: number;
  lowLying: number;
  unclassified: number;
}

export interface FloodAreaStatistics {
  total: number;
  historicalPolygons: number;
  radarAreas: number;
  managed: ManagedAreaSummary;
}

async function fetchMapAreaCounts(): Promise<Pick<FloodAreaStatistics, "historicalPolygons" | "radarAreas">> {
  const [history, radar] = await Promise.all([fetchHistoricalAreas(), fetchHistoricalRadar()]);
  const historicalIds = new Set(history.features.map(({ properties }) => {
    const id = properties?.id;
    if (typeof id !== "string" || !id.trim()) {
      throw new Error("Lớp đa giác lịch sử có bản ghi thiếu mã định danh.");
    }
    return id.trim();
  }));
  const radarGeometries = new Set(radar.features.map(({ geometry }) =>
    JSON.stringify([geometry.type, geometry.coordinates]),
  ));
  return { historicalPolygons: historicalIds.size, radarAreas: radarGeometries.size };
}

export function parseManagedAreaSummary(value: unknown): ManagedAreaSummary {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error("Thống kê vùng quản lý không hợp lệ.");
  const summary = value as Record<string, unknown>;
  const byType = summary.byAreaType;
  if (typeof byType !== "object" || byType === null || Array.isArray(byType)) throw new Error("Thống kê loại vùng không hợp lệ.");
  const counts = byType as Record<string, unknown>;
  const valid = (n: unknown): n is number => typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
  if (!valid(summary.total) || !valid(counts.flood) || !valid(counts.low_lying) || !valid(counts.unclassified) ||
    summary.total !== counts.flood + counts.low_lying + counts.unclassified) {
    throw new Error("Thống kê vùng quản lý không khớp.");
  }
  return { total: summary.total, flood: counts.flood, lowLying: counts.low_lying, unclassified: counts.unclassified };
}


async function fetchManagedAreaReport(token: string): Promise<ManagedAreaSummary> {
  return parseManagedAreaSummary(await apiGet<unknown>("/admin/flood-areas/summary", token));
}

export function fetchFloodAreaStatistics(token: string) {
  const managed = fetchManagedAreaReport(token);
  const combined = Promise.all([fetchMapAreaCounts(), managed]).then(([map, admin]): FloodAreaStatistics => ({
    ...map,
    managed: admin,
    total: map.historicalPolygons + map.radarAreas + admin.total,
  }));
  return { managed, combined };
}
