import { apiGet, ApiError } from "../../api/http";
import { fetchSosSummary } from "./sos/sosApi";
import type { SosSummary } from "./sos/sosTypes";
import type { AdminUser, FloodArea } from "../../types/admin";
import { floodWarningApi } from "./flood-warning/floodWarningApi";
import type { FloodWarning } from "./flood-warning/floodWarningTypes";
import { fetchAdminSafeLocations } from "./safe-location/safeLocationApi";
import type { SafeLocation } from "./safe-location/safeLocationTypes";
import { fetchFloodAreaStatistics, type FloodAreaStatistics,} from "./flood-area/floodAreaStatistics";



export type Section<T> = { ok: true; data: T } | { ok: false; status: number };

export interface AdminOverview {
  alerts: Section<FloodWarning[]>;
  areas: Section<FloodArea[]>;
  areaStats: Section<FloodAreaStatistics>;
  safeLocations: Section<SafeLocation[]>;

  sos: Section<SosSummary>;

  users: Section<AdminUser[]>;

  apiLatencyMs: number | null;

  unauthorized: boolean;
  updatedAt: Date;
}

async function settle<T>(request: Promise<T>): Promise<Section<T>> {
  try {
    return { ok: true, data: await request };
  } catch (error) {
    return { ok: false, status: error instanceof ApiError ? error.status : 0 };
  }
}

async function measureHealth(): Promise<number | null> {
  const start = performance.now();
  try {
    await apiGet<unknown>("/health");
    return Math.round(performance.now() - start);
  } catch {
    return null;
  }
}

export async function fetchAdminOverview(
  token: string
): Promise<AdminOverview> {
  const [
    alerts,
    areas,
    areaStats,
    safeLocations,
    sos,
    users,
    apiLatencyMs,
  ] = await Promise.all([
    settle(floodWarningApi.list("active")),

    settle(
      apiGet<{ floodAreas: FloodArea[] }>(
        "/flood-areas",
        token
      ).then((data) => data.floodAreas ?? [])
    ),

    settle(fetchFloodAreaStatistics(token)),

    settle(fetchAdminSafeLocations(token)),

    settle(fetchSosSummary(token)),

    settle(
      apiGet<{ users: AdminUser[] }>(
        "/admin/users",
        token
      ).then((data) => data.users ?? [])
    ),

    measureHealth(),
  ]);

  const sections = [
    alerts,
    areas,
    areaStats,
    safeLocations,
    sos,
    users,
  ];

  return {
    alerts,
    areas,
    areaStats,
    safeLocations,
    sos,
    users,
    apiLatencyMs,
    unauthorized: sections.some(
      (s) => !s.ok && s.status === 401
    ),
    updatedAt: new Date(),
  };
}
