import { useEffect, useRef, useState } from 'react';
import { CircleMarker, MapContainer, Popup, Tooltip, TileLayer, useMap } from 'react-leaflet';
import { Link } from 'react-router-dom';
import { latLngBounds } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import '../../map/floodMap.css';
import type { DirectSosRequest } from '../../../types/rescueDirect';
import { useAuth } from '../../../context/AuthContext';
import { actorLabel, STATE_LABEL, WATER_LABEL, MISSING, sosCode, timeLabel, sourceLabel, situationsLabel } from '../sosDirect';
import { SOS_MAP_COLORS, directionsUrl, hasMapLocation, groupMapLocations } from '../sosMapData';

function Controls({ items }: { items: DirectSosRequest[] }) {
  const map = useMap();
  const fittedInitialResults = useRef(false);
  const points = items.flatMap(item => item.location && hasMapLocation(item)
    ? [[item.location.latitude, item.location.longitude] as [number, number]] : []);

  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize({ pan: false }));
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);

  useEffect(() => {
    // Fit on the first valid result for this tab. Later polling leaves the camera under user control.
    if (fittedInitialResults.current || !points.length) return;
    fittedInitialResults.current = true;
    map.invalidateSize({ pan: false });
    map.fitBounds(latLngBounds(points), { padding: [40, 40], maxZoom: 15, animate: false });
  }, [map, points]);

  return <button type="button" className="absolute bottom-8 left-3 z-[1000] rounded bg-slate-950 px-3 py-2 text-white"
    onClick={() => {
      map.invalidateSize();
      if (points.length) map.fitBounds(latLngBounds(points), { padding: [40, 40], maxZoom: 15 });
    }} disabled={!points.length}>Xem toàn bộ SOS</button>;
}

export function SosOperationsMap({ items }: { items: DirectSosRequest[] | null }) {
  const { user } = useAuth();
  const [tileError, setTileError] = useState(false);
  const [round, setRound] = useState(0);
  const located = (items ?? []).filter(hasMapLocation);
  const groups = groupMapLocations(located);
  const key = (import.meta.env.VITE_MAPTILER_KEY ?? '').trim();
  return <section className="space-y-3 rounded-xl border border-border bg-card p-4" aria-label="Bản đồ yêu cầu SOS">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg font-bold">Bản đồ cứu hộ</h2>
    </div>
    <p className="text-sm">🔴 Chờ cứu hộ · 🟢 Đã cứu · ⚪ Trạng thái cũ/khác</p>
    {items && items.length > located.length && <p role="status" className="text-sm text-muted">{items.length - located.length} SOS chưa có vị trí hợp lệ; không hiển thị marker.</p>}
    {!key && <p role="status" className="text-amber-300">Chưa cấu hình VITE_MAPTILER_KEY để tải bản đồ nền.</p>}
    {tileError && <p role="status" className="text-amber-300">Chưa tải được một số ô bản đồ. <button className="underline" onClick={() => { setTileError(false); setRound(value => value + 1); }}>Thử lại nền bản đồ</button></p>}
    <div className="relative z-0 overflow-hidden rounded-xl border border-border">
      <MapContainer center={[16.0544, 108.2022]} zoom={12} className="floodguard-map" style={{ height: 520, width: '100%' }}>
        {key && <TileLayer key={round} tileSize={512} zoomOffset={-1} maxZoom={19}
          url={`https://api.maptiler.com/maps/streets-v4/{z}/{x}/{y}.png?key=${encodeURIComponent(key)}`}
          attribution='&copy; <a href="https://www.maptiler.com/copyright/">MapTiler</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
          eventHandlers={{ tileerror: () => setTileError(true) }} />}
        {groups.map(group => <CircleMarker key={group.key} center={[group.latitude, group.longitude]} radius={group.items.length > 1 ? 14 : 9}
          pathOptions={{ color: '#ffffff', weight: 2, fillOpacity: 1,
            fillColor: group.items.some(item => item.state === 'active') ? SOS_MAP_COLORS.active :
              group.items.every(item => item.state === 'rescued') ? SOS_MAP_COLORS.rescued : SOS_MAP_COLORS.legacy_other }}>
          {group.items.length > 1 && <Tooltip permanent direction="center" className="font-bold">{group.items.length} SOS</Tooltip>}
          <Popup>
            {group.items.length > 1 && <p><strong>{group.items.length} SOS trùng tọa độ</strong> — chọn đúng mã bên dưới.</p>}
            {group.items.map(item => <div key={item.id} className="border-b border-slate-200 py-2"><strong>{sosCode(item.id)}</strong><p>{item.state ? STATE_LABEL[item.state] : MISSING}</p><p>{sourceLabel(item.source)}</p>
            <p>{item.numberOfPeople ?? MISSING} người · {situationsLabel(item.situations)}</p>
            <p>Mức nước: {item.waterLevel ? WATER_LABEL[item.waterLevel] ?? MISSING : MISSING}</p>
            <p>Hệ thống nhận vị trí lúc: {timeLabel(item.locationReceivedAt)}</p>
            {item.state === 'rescued' && <p>Người xác nhận: {actorLabel(item.completedBy, user)}<br />Hoàn tất: {timeLabel(item.completedAt)}</p>}
            <Link to={`/rescue/sos/${encodeURIComponent(item.id)}`}>Xem chi tiết</Link>
            {' · '}<a href={directionsUrl(item)!} target="_blank" rel="noopener noreferrer">Mở chỉ đường</a>
            </div>)}
          </Popup>
        </CircleMarker>)}
        <Controls items={items ?? []} />
      </MapContainer>
    </div>

  </section>;
}
