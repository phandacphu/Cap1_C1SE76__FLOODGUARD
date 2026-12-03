import { useAutoDataRefresh } from "../../hooks/useAutoDataRefresh";
import { RescuerLocationControl } from './RescuerLocationControl';
import { createRescueWarningApi } from '../rescue/warnings/warningApi';
import { useWarningResource } from '../rescue/warnings/useWarningResource';
import { WarningFeedback } from '../rescue/warnings/WarningFeedback';
import { warningTime } from '../rescue/warnings/warningData';
import { Link } from 'react-router-dom';
import { historicalPointIndex, historicalPopupHtml } from './historicalDetails';
import { AREA_TYPE_COLOR, AREA_TYPE_LABEL } from '../admin/flood-area/floodAreaTypes';
import { historicalFloodIcon } from './historicalFloodIcon';
import { useHistoricalLayers } from './useHistoricalLayers';
import type { HistoricalLayerKey } from '../admin/flood-area/historicalMapService';
import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './floodMap.css';
import { floodAreaService, isValidFloodArea } from '../../api/floodAreaService';
import { useAuth } from '../../context/AuthContext';
import { AppShell } from '../../components/layout/AppShell';
import { AdminHeader } from '../../components/layout/AdminHeader';
import { RescueLayout } from '../../components/layout/RescueLayout';
import { ADMIN_NAV } from '../../components/layout/navConfig';
import type { FloodArea } from '../../types/floodArea';

const AREA_STYLES = {
  flood: { stroke: AREA_TYPE_COLOR.flood, fill: AREA_TYPE_COLOR.flood, label: AREA_TYPE_LABEL.flood, badge: 'bg-yellow-950 text-yellow-300' },
  low_lying: { stroke: AREA_TYPE_COLOR.low_lying, fill: AREA_TYPE_COLOR.low_lying, label: AREA_TYPE_LABEL.low_lying, badge: 'bg-red-950 text-red-300' },
  unknown: { stroke: '#94a3b8', fill: '#475569', label: 'Chưa phân loại', badge: 'bg-slate-800 text-slate-300' },
};
const areaStyle = (area: FloodArea) => AREA_STYLES[area.areaType ?? 'unknown'];

const escapeHtml = (unsafe?: string | null): string => {
  if (!unsafe) return '';
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
};

type FilterStatus = 'all' | 'flood' | 'low_lying' | 'unknown';

type FloodMapViewProps = { embedded?: boolean };

export const FloodMapView: React.FC<FloodMapViewProps> = ({ embedded = false }) => {
  const { user, token } = useAuth();

  return <FloodMapContent key={JSON.stringify([user?.id, user?.role, token])} embedded={embedded} />;
};

const FloodMapContent: React.FC<FloodMapViewProps> = ({ embedded = false }) => {
  const { user, token } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const isRescue = user?.role === 'RESCUE_STAFF';
  const [showRegions, setShowRegions] = useState(isRescue);
  const showHistory = isRescue && showRegions;
  const mapTilerKey = (import.meta.env.VITE_MAPTILER_KEY ?? '').trim();

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const polygonLayerGroupRef = useRef<L.FeatureGroup | null>(null);
  const historyLayerGroupRef = useRef<L.FeatureGroup | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const initialAreaFitRef = useRef(false);

  const [floodAreas, setFloodAreas] = useState<FloodArea[]>([]);
  const [dataLoading, setDataLoading] = useState<boolean>(true);
  const [dataError, setDataError] = useState<string | null>(null);

  const [selectedArea, setSelectedArea] = useState<FloodArea | null>(null);
  const [reloadTrigger, setReloadTrigger] = useState<number>(0);
  const [autoAreaRound, setAutoAreaRound] = useState(0);
  const areaRequestKey = `${reloadTrigger}:${autoAreaRound}`;
  const [settledAreaKey, setSettledAreaKey] = useState("");
  const historyKeys: HistoricalLayerKey[] = isRescue && showHistory
    ? ['points', 'areas', 'buffers', 'radar'] : [];
  const historyLayers = useHistoricalLayers(historyKeys, String(reloadTrigger));
  const historyLoading = historyKeys.some(key => !historyLayers[key]?.snapshot && !historyLayers[key]?.error);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const isStaleData = lastUpdated !== null && dataError !== null;
  const [statusFilter, setStatusFilter] = useState<FilterStatus>('all');
  const [tileErrorCount, setTileErrorCount] = useState<number>(0);

  const warningSource = useMemo(() => createRescueWarningApi(token), [token]);
  const loadAlerts = useCallback((signal: AbortSignal) => warningSource.active(signal), [warningSource]);
  const warningIdentity = token && user && (isAdmin || isRescue)
    ? JSON.stringify([token, user.id, user.role]) : '';
  const alerts = useWarningResource(warningIdentity, loadAlerts, reloadTrigger);
  const alertsLoading = alerts.loading;
  const adminAlertCount = alerts.data?.length;


  useEffect(() => {
    let ignore = false;

    const loadFloodAreas = async () => {
      try {
        const { value: data, fetchedAt } = await floodAreaService.getFloodAreasSnapshot(reloadTrigger > 0 || autoAreaRound > 0);
        if (!ignore) {
          setFloodAreas(data);
          setDataError(null);
          setLastUpdated(new Date(fetchedAt));
        }
      } catch (err: unknown) {
        if (!ignore) {
          const errMsg = err instanceof Error ? err.message : 'Lỗi kết nối máy chủ API vùng ngập';
          setDataError(errMsg);

        }
      } finally {
        if (!ignore) {
          setDataLoading(false);
          setSettledAreaKey(areaRequestKey);
        }
      }
    };

    void loadFloodAreas();

    return () => {
      ignore = true;
    };
  }, [reloadTrigger, autoAreaRound, areaRequestKey]);

  const autoRefreshAreas = useCallback(() => {
    setAutoAreaRound(value => value + 1);
  }, []);

  useAutoDataRefresh(autoRefreshAreas, {
    enabled: isAdmin || (isRescue && showRegions),
    busy: dataLoading || settledAreaKey !== areaRequestKey,
  });

  const handleRetry = useCallback(() => {
    setDataLoading(true);


    setReloadTrigger((prev) => prev + 1);
  }, []);


  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const daNangCenter: L.LatLngExpression = [16.0544, 108.2022];
    const map = L.map(mapContainerRef.current, {
      center: daNangCenter,
      zoom: 12,
      zoomControl: true,
    });
    if (isRescue) {
      map.on('dragstart zoomstart', () => { initialAreaFitRef.current = true; });
    }

    const tileLayer = mapTilerKey ? L.tileLayer(
      `https://api.maptiler.com/maps/streets-v4/{z}/{x}/{y}.png?key=${encodeURIComponent(mapTilerKey)}`,
      {
        tileSize: 512,
        zoomOffset: -1,
        minZoom: 1,
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.maptiler.com/copyright/" target="_blank" rel="noopener">MapTiler</a> &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>',
        referrerPolicy: 'strict-origin-when-cross-origin',
      },
    ) : null;

    if (isRescue) {
      const pane = map.createPane('flood-history');
      pane.style.zIndex = '390';
      pane.style.pointerEvents = 'none';
      const interactivePane = map.createPane('hist-interactive');
      interactivePane.style.zIndex = '410';
      interactivePane.style.pointerEvents = 'auto';

      const pointPane = map.createPane('hist-points');
      pointPane.style.zIndex = '430';
      pointPane.style.pointerEvents = 'auto';
    }

    tileLayerRef.current = tileLayer;
    const failedTiles = new Set<HTMLImageElement>();
    tileLayer?.on('tileerror', event => {
      failedTiles.add(event.tile as HTMLImageElement);
      setTileErrorCount(failedTiles.size);
    });
    tileLayer?.on('tileload', event => {
      failedTiles.delete(event.tile as HTMLImageElement);
      setTileErrorCount(failedTiles.size);
    });
    tileLayer?.on('tileunload', event => {
      failedTiles.delete(event.tile as HTMLImageElement);
      setTileErrorCount(failedTiles.size);
    });
    const retryTiles = () => { map.invalidateSize(); tileLayer?.redraw(); };
    window.addEventListener('online', retryTiles);

    tileLayer?.addTo(map);

    polygonLayerGroupRef.current = L.featureGroup().addTo(map);
    mapInstanceRef.current = map;
    initialAreaFitRef.current = false;

    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(mapContainerRef.current);

    return () => {
      window.removeEventListener('online', retryTiles);
      observer.disconnect();
      tileLayer?.off();
      tileLayerRef.current = null;
      polygonLayerGroupRef.current = null;
      map.remove();
      mapInstanceRef.current = null;
    };
  }, [mapTilerKey, isRescue]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !isRescue || !showHistory) return;
    const group = L.featureGroup().addTo(map);
    historyLayerGroupRef.current = group;
    const keys: HistoricalLayerKey[] = ['points', 'areas', 'buffers', 'radar'];
    const pointIndex = historicalPointIndex(historyLayers.points?.snapshot?.data);
    keys.forEach(key => {
      const data = historyLayers[key]?.snapshot?.data;
      if (!data) return;
      L.geoJSON(data as unknown as GeoJSON.FeatureCollection, {
        pane: key === 'points' ? 'hist-points' : key === 'areas' ? 'hist-interactive' : 'flood-history', interactive: key === 'points' || key === 'areas',
        style: () => {

          const color = AREA_TYPE_COLOR.low_lying;
          return { color, fillColor: color, weight: 2.5, opacity: 0.95, fillOpacity: 0.3 };
        },
        pointToLayer: (_feature, position) => L.marker(position, { pane: 'hist-points', interactive: true, icon: historicalFloodIcon }),
        onEachFeature: (feature, layer) => {
          if (key !== 'points' && key !== 'areas') return;
          layer.bindPopup(historicalPopupHtml(
            feature as import('../admin/flood-area/historicalMapService').HistoricalFeature,
            pointIndex, Boolean(historyLayers[key]?.error || (key === 'areas' && historyLayers.points?.error)),
            historyLayers[key]!.snapshot!.fetchedAt,
          ), { maxWidth: 360, maxHeight: 320 });
        },
      }).addTo(group);
    });
    return () => {
      historyLayerGroupRef.current = null;
      map.removeLayer(group);
    };
  }, [isRescue, showHistory, historyLayers, mapTilerKey]);

  const filteredAreas = useMemo(() => {
    const classified = floodAreas.filter(area => statusFilter === 'all' ||
      (statusFilter === 'unknown' ? area.areaType == null : area.areaType === statusFilter));
    return classified;
  }, [floodAreas, statusFilter]);


  const renderPolygons = useCallback(() => {
    if (!mapInstanceRef.current || !polygonLayerGroupRef.current) return;

    polygonLayerGroupRef.current.clearLayers();
    if (isRescue && !showRegions) { mapInstanceRef.current.closePopup(); return; }
    const bounds: L.LatLngExpression[] = [];

    filteredAreas.forEach((area) => {
      if (isValidFloodArea(area)) {
        const validPoints = area.geometry.points;

        const latLngs: L.LatLngExpression[] = validPoints.map((pt) => {
          const point: [number, number] = [pt.latitude, pt.longitude];
          bounds.push(point);
          return point;
        });

        const colorCfg = areaStyle(area);
        const isAreaActive = area.areaType != null;
        const polygon = L.polygon(latLngs, {
          color: colorCfg.stroke,
          weight: isAreaActive ? 2.5 : 1.5,
          dashArray: isAreaActive ? undefined : '5, 5',
          opacity: isAreaActive ? 0.95 : 0.4,
          fillColor: colorCfg.fill,
          fillOpacity: isAreaActive ? 0.4 : 0.12,
        });

        const safeName = escapeHtml(area.name);
        const safeSource = escapeHtml(area.source || 'Hệ thống FloodGuard');
        const safeDesc = escapeHtml(area.description || 'Không có mô tả chi tiết');

        const popupContent = `
          <div style="color: #0f172a; font-family: ui-monospace, monospace; padding: 4px; font-size: 11px; line-height: 1.5;">
            <b style="font-size: 12px; color: ${isAreaActive ? '#0284c7' : '#64748B'};">${safeName}</b><br/>
            <b>Loại vùng:</b> ${colorCfg.label} (${escapeHtml(area.areaType ?? 'unknown')})<br/>
            <span>Dữ liệu tham khảo, không xác nhận ngập hiện tại.</span><br/>
            <b>Nguồn tin:</b> ${safeSource}<br/>
            <p style="margin: 4px 0 0 0; color: #475569;">${safeDesc}</p>
            <p>Bản tin cảnh báo áp dụng chung cho toàn bộ vùng công bố, không gắn riêng với vùng này.</p>
          </div>
        `;

        polygon.bindPopup(popupContent);
        polygon.on('click', () => setSelectedArea(area));
        polygonLayerGroupRef.current?.addLayer(polygon);
      }
    });

    if (!initialAreaFitRef.current && !isRescue && bounds.length > 0 && mapInstanceRef.current) {
      initialAreaFitRef.current = true;
      const first = filteredAreas[0];
      if (first) mapInstanceRef.current.fitBounds(first.geometry.points.map(p => [p.latitude, p.longitude] as [number, number]), { padding: [24, 24], maxZoom: 14 });
    }
  }, [filteredAreas, isRescue, showRegions]);

  useEffect(() => {
    if (mapInstanceRef.current) {
      renderPolygons();
    }
  }, [renderPolygons]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !isRescue || !showRegions || dataLoading || historyLoading || initialAreaFitRef.current) return;

    const bounds = L.latLngBounds([]);
    const areas = polygonLayerGroupRef.current?.getBounds();
    const history = historyLayerGroupRef.current?.getBounds();
    if (areas?.isValid()) bounds.extend(areas);
    if (history?.isValid()) bounds.extend(history);
    if (!bounds.isValid()) return;

    initialAreaFitRef.current = true;
    map.fitBounds(bounds, { padding: [28, 28], maxZoom: 12, animate: false });
  }, [isRescue, showRegions, dataLoading, historyLoading, filteredAreas, historyLayers]);

  const missingAreaTypes = (['flood', 'low_lying'] as const)
    .filter(type => !floodAreas.some(area => area.areaType === type))
    .map(type => AREA_TYPE_LABEL[type].toLocaleLowerCase('vi'));

  const mapLegend = (
          <div className="flex flex-wrap gap-3 text-xs text-slate-300" aria-label="Chú giải">
            <span>🟡 Vùng ngập</span><span>🔴 Vùng trũng</span>
            {isRescue && <span><svg width="12" height="16" viewBox="0 0 24 32" aria-hidden="true" className="inline"><path d="M12 30C9 25 2 17 2 11a10 10 0 0 1 20 0c0 6-7 14-10 19Z" fill={AREA_TYPE_COLOR.low_lying} stroke="white" strokeWidth="2"/><circle cx="12" cy="11" r="3.5" fill="white"/></svg> Ngập lịch sử</span>}
          </div>
  );

  const mapContent = (
    <div className="w-full space-y-4 font-sans text-slate-100 pb-6">
      {isAdmin && (
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 border-b border-[#1E3A5F]/40 pb-3">
        {                                                 }
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-[#081B30] border border-[#1E3A5F] rounded-lg p-0.5 text-xs font-mono">
            {([['all', 'Tất cả'], ['flood', 'Vùng ngập'], ['low_lying', 'Vùng trũng']] as const).map(([value, label]) => (
              <button key={value} type="button" aria-pressed={statusFilter === value}
                onClick={() => setStatusFilter(value)}
                className={`px-2.5 py-1 rounded-md transition-colors ${statusFilter === value ? 'bg-cyan-600 text-white font-bold' : 'text-slate-400 hover:text-white'}`}>
                {label}
              </button>
            ))}
          </div>


        </div>
      </div>

      )}

      {isRescue ? (
        <div className={`flex flex-wrap items-center rounded-xl border border-[#1E3A5F] bg-[#081B30] ${embedded ? 'gap-x-3 gap-y-2 px-3 py-2' : 'gap-x-6 gap-y-3 px-4 py-3'}`}>
          {embedded && (
            <button type="button" onClick={handleRetry} disabled={dataLoading || alertsLoading}
              className="rounded-lg border border-slate-600 px-2.5 py-2 text-xs font-semibold text-slate-200 disabled:opacity-50">
              Làm mới bản đồ
            </button>
          )}
          <button type="button" aria-pressed={showRegions}
            onClick={() => { setShowRegions(value => !value); setStatusFilter('all'); }}
            className={`rounded-lg border py-2 font-semibold ${embedded ? 'px-2.5 text-xs' : 'px-4 text-sm'} ${showRegions ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300' : 'border-slate-600 text-slate-200'}`}>
            Vùng ngập
          </button>
          {mapLegend}
          {historyLoading && <span role="status" className="text-xs text-slate-400">Đang tải lớp lịch sử…</span>}
          {showRegions && historyKeys.filter(key => historyLayers[key]?.error).map(key => <p key={key} role="status" className="text-xs text-amber-300">{({ points: 'Điểm lịch sử', areas: 'Đa giác HIST', buffers: 'Vùng đệm', radar: 'Radar' })[key]}: {historyLayers[key]?.error}</p>)}
        </div>
      ) : null}
      {isRescue && showRegions && !dataLoading && !dataError && lastUpdated && missingAreaTypes.length > 0 && (
        <p role="status" className="text-xs text-slate-300">
          Chưa có dữ liệu {missingAreaTypes.join(' và ')} được công bố.
        </p>
      )}
      <section aria-label="Bản tin cảnh báo trên bản đồ" className="text-xs text-slate-300 space-y-2">
        <WarningFeedback resource={alerts} noun="bản tin cảnh báo" />
        {alerts.data !== null && (
          <details>
            <summary className="cursor-pointer">
              {alerts.data.length} bản tin đang bật
              {(alerts.loading || alerts.error) && ' · Dữ liệu lần tải trước, chưa xác nhận lại'}
            </summary>
            <p className="mt-2">Phạm vi chung: toàn bộ vùng công bố. Không có bản tin không đồng nghĩa khu vực an toàn.</p>
            {alerts.data.map(item => (
              <article key={item.id} className="mt-2 border-t border-slate-700 pt-2">
                <p className="font-semibold">{item.title}</p>
                <p className="whitespace-pre-wrap">{item.content}</p>
                <p>Bắt đầu {warningTime(item.startAt)} · {warningTime(item.endAt)} · GMT+7</p>
                {isRescue && <Link className="text-cyan-300 underline" to={`/rescue/flood-warnings/${encodeURIComponent(item.id)}`}>Xem chi tiết bản tin</Link>}
              </article>
            ))}
          </details>
        )}
      </section>
      {(isAdmin || isStaleData) && <div className="flex flex-wrap items-center gap-3">
        {isStaleData && <span className="text-xs text-amber-300">Dữ liệu lưu tạm</span>}
          {isAdmin && mapLegend}
      </div>}
      {                                                                 }
      {dataError && (
        <div className="bg-rose-950/60 border border-rose-700 p-3.5 rounded-lg text-rose-200 text-xs font-mono flex items-center justify-between shadow-lg">
          <div>
            <span className="font-bold">⚠️ [LỖI KẾT NỐI API]: </span>
            <span>{dataError}</span>
            {isStaleData && (
              <span className="block text-amber-300 mt-0.5 text-[11px]">
                Lưu ý: Các đa giác hiển thị bên dưới là bản sao lưu tạm thời từ lần tải thành công trước, không phản ánh hiện trạng mới nhất.
              </span>
            )}
          </div>
          <button
            onClick={handleRetry}
            disabled={dataLoading}
            className="px-3 py-1.5 bg-rose-900/90 hover:bg-rose-800 rounded text-xs font-mono border border-rose-500 transition-colors whitespace-nowrap ml-3"
          >
            Thử lại
          </button>
        </div>
      )}

      {                                                                    }
      {(!mapTilerKey || tileErrorCount > 0) && (
        <div className="bg-amber-950/50 border border-amber-600/70 p-2.5 rounded-lg text-amber-200 text-xs font-mono flex items-center justify-between">
          <span>{!mapTilerKey ? '⚠️ Chưa cấu hình VITE_MAPTILER_KEY trong web/.env.local. Hãy thêm key và khởi động lại npm run dev.' : '⚠️ Một số mảnh bản đồ nền MapTiler không tải được. Vui lòng kiểm tra mạng, API key và hạn mức sử dụng.'}</span>
          <button
            onClick={() => {
              if (mapInstanceRef.current) {
                mapInstanceRef.current.invalidateSize();
                tileLayerRef.current?.redraw();

              }
            }}
            className="px-2 py-0.5 bg-amber-900 rounded border border-amber-500 text-[11px]"
          >
            Nạp lại map
          </button>
        </div>
      )}

      <div className={isAdmin ? "grid grid-cols-1 gap-4 lg:grid-cols-4" : "w-full"}>
        <div className={`bg-[#081B30] border border-[#1E3A5F] rounded-2xl overflow-hidden relative shadow-lg ${isAdmin ? "lg:col-span-3 min-h-[560px]" : "min-h-[360px]"}`}>
          {dataLoading && (
            <div className="absolute inset-0 bg-[#081B30]/90 z-20 flex flex-col items-center justify-center space-y-2 font-mono text-xs text-cyan-400">
              <div className="w-6 h-6 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
              <span>Đang tải dữ liệu vùng ngập và khởi tạo bản đồ MapTiler...</span>
            </div>
          )}
          <div ref={mapContainerRef} className="floodguard-map w-full z-0" style={{ height: embedded ? "clamp(260px, calc(100dvh - 340px), 560px)" : isRescue ? "clamp(360px, calc(100dvh - 270px), 900px)" : 560 }} />
          {isRescue && !embedded && <RescuerLocationControl mapRef={mapInstanceRef} />}
        </div>

        {isAdmin && (
        <div className="bg-[#081B30] border border-[#1E3A5F] rounded-xl p-4 flex flex-col justify-between shadow-lg">
          <div>
            <div className="flex items-center justify-between border-b border-[#1E3A5F]/40 pb-2">
              <span className="text-xs font-bold font-mono text-cyan-300 uppercase">Danh sách vùng ({filteredAreas.length})</span>
              <span className="text-[10px] font-mono text-slate-400">
                {statusFilter === 'flood' ? 'Vùng ngập' : statusFilter === 'low_lying' ? 'Vùng trũng' : statusFilter === 'unknown' ? 'Chưa phân loại' : 'Tất cả'}
              </span>
            </div>

            <div className="space-y-2 mt-3 max-h-[460px] overflow-y-auto pr-1">
              {filteredAreas.length === 0 && !dataLoading && (
                <div className="text-xs font-mono text-slate-400 text-center py-10">
                  {dataError && !isStaleData ? 'Không thể nạp dữ liệu từ máy chủ.' : 'Không có vùng ngập nào trong bộ lọc này.'}
                </div>
              )}
              {filteredAreas.map((area) => {
                const cfg = areaStyle(area);
                const isSelected = selectedArea?.id === area.id;
                const isAreaActive = area.areaType != null;

                return (
                  <div
                    key={area.id}
                    onClick={() => {
                      setSelectedArea(area);
                      mapInstanceRef.current?.fitBounds(area.geometry.points.map(p => [p.latitude, p.longitude] as [number, number]), { padding: [24, 24], maxZoom: 15 });
                    }}
                    className={`p-2.5 rounded-lg border text-xs font-mono cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#122B48] border-cyan-400 text-white shadow-md'
                        : isAreaActive
                        ? 'bg-[#051424] border-[#1E3A5F]/60 text-slate-300 hover:border-slate-500'
                        : 'bg-[#040f1a]/60 border-slate-700/40 text-slate-400 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`font-semibold truncate ${!isAreaActive ? 'text-slate-400' : ''}`}>{area.name}</span>
                      <span className={`text-[10px] px-1.5 py-0.2 rounded font-mono ${isAreaActive ? cfg.badge : 'bg-slate-800 text-slate-400 border border-slate-700'}`}>
                        {cfg.label}
                      </span>
                    </div>
                    <p className="mt-1 text-[10px] text-amber-200">
                      Bản tin áp dụng chung, không gắn riêng với vùng.
                    </p>
                    <div className="text-[10px] font-mono mt-1 flex items-center justify-between">
                      <span className={isAreaActive ? 'text-emerald-400' : 'text-slate-500'}>
                        {cfg.label}
                      </span>
                      <span className="text-slate-500 truncate max-w-[100px]">{area.source || 'Chưa rõ nguồn'}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="border-t border-[#1E3A5F]/40 pt-3 mt-3 flex items-center justify-between text-[11px] font-mono text-slate-400">
            <span>Vùng đa giác từ API</span>
            <button
              onClick={handleRetry}
            disabled={dataLoading}
              className="hover:text-cyan-400 underline"
            >
              Làm mới
            </button>
          </div>
        </div>
        )}
      </div>
    </div>
  );

  if (embedded && isRescue) {
    return (
      <div className="rw-embedded-map">
        {mapContent}
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <RescueLayout
        loading={dataLoading}
        onRefresh={handleRetry}
        updatedAt={lastUpdated}
      >
        {mapContent}
      </RescueLayout>
    );
  }

  return (
    <AppShell
      nav={ADMIN_NAV}
      brandSub="COMMAND C4I"
      brandTag="ADMIN"
      roleLabel="QUẢN TRỊ VIÊN C4I"
      accent="water"
      header={<AdminHeader alertCount={alertsLoading || alerts.error ? undefined : adminAlertCount} title="Bản đồ trực quan" />}
    >
      {mapContent}
    </AppShell>
  );
};

export default FloodMapView;
