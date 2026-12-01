
import { useEffect, useState } from "react";
import type { LatLngTuple } from "leaflet";
import {
  MapContainer,
  Marker,
  TileLayer,
  Tooltip,
  useMap,
  useMapEvents,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";

import {
  validCoordinates,
  type Coordinates,
  type SafeLocation,
} from "./safeLocationTypes";
import { mapGpsPin } from "../mapGpsPin";



const viewportFallback: LatLngTuple = [16.0544, 108.2022];

const greenGpsPin = mapGpsPin("green");
const selectedGreenGpsPin = mapGpsPin("green", true);


function PanToPoint({ point }: { point: Coordinates | null }) {
  const map = useMap();
  const latitude = point?.latitude;
  const longitude = point?.longitude;

  useEffect(() => {
    if (latitude !== undefined && longitude !== undefined) {
      map.setView([latitude, longitude], map.getZoom());
    }
  }, [map, latitude, longitude]);

  return null;
}



function RefreshModalMapSize() {
  const map = useMap();

  useEffect(() => {
    const refresh = () => {
      map.invalidateSize({
        pan: false,
        debounceMoveend: true,
      });
    };




    const observer = new ResizeObserver(refresh);
    observer.observe(map.getContainer());


    const frame = window.requestAnimationFrame(refresh);


    const timer1 = window.setTimeout(refresh, 150);
    const timer2 = window.setTimeout(refresh, 400);

    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer1);
      window.clearTimeout(timer2);
    };
  }, [map]);

  return null;
}


function PickPoint({
  onPick,
}: {
  onPick?: (point: Coordinates) => void;
}) {
  useMapEvents({
    click: ({ latlng }) => {
      onPick?.({
        latitude: Number(latlng.lat.toFixed(6)),
        longitude: Number(latlng.wrap().lng.toFixed(6)),
      });
    },
  });

  return null;
}

interface FormMapProps {
  point: Coordinates | null;
  name?: string;
  demo: boolean;
  onPick?: (point: Coordinates) => void;
}


export function SafeLocationMap({
  point,
  name,
  demo,
  onPick,
}: FormMapProps) {
  const [tileError, setTileError] = useState(false);

  const position: LatLngTuple | null = point
    ? [point.latitude, point.longitude]
    : null;

  return (
    <div className="space-y-2">
      <div className="relative isolate h-56 overflow-hidden rounded-xl border border-border bg-bg">
        <MapContainer
          center={position ?? viewportFallback}
          zoom={13}
          scrollWheelZoom={false}
          className="h-full w-full"
        >
          <TileLayer
            attribution="&copy; OpenStreetMap contributors"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            eventHandlers={{
              tileerror: () => setTileError(true),
            }}
          />

          {                                                }
          <RefreshModalMapSize />

          {                                                                     }
          <PanToPoint point={point} />

          {                                                      }
          <PickPoint onPick={onPick} />

          {                                                 }
          {position && (
            <Marker position={position} icon={greenGpsPin}>
              <Tooltip>
                {demo ? "DỮ LIỆU MẪU · " : ""}
                {name || "Vị trí đang nhập"}
              </Tooltip>
            </Marker>
          )}
        </MapContainer>

        {demo && (
          <span className="pointer-events-none absolute right-2 top-2 z-[1000] rounded bg-bg px-2 py-1 font-mono text-xs font-bold text-warn">
            DỮ LIỆU MẪU
          </span>
        )}
      </div>

      {tileError && (
        <p role="status" className="text-xs text-warn">
          Không tải được nền bản đồ; tọa độ nhập vẫn được giữ nguyên.
        </p>
      )}
    </div>
  );
}

interface OverviewProps {
  locations: SafeLocation[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  demo: boolean;
}



export function SafeLocationOverviewMap({
  locations,
  selectedId,
  onSelect,
  demo,
}: OverviewProps) {
  const [tileError, setTileError] = useState(false);

  const valid = locations.filter((location) =>
    validCoordinates(location.location)
  );

  const selectedPoint =
    valid.find((location) => location.id === selectedId)?.location ?? null;

  const first = valid[0]?.location ?? null;

  const initialCenter: LatLngTuple = first
    ? [first.latitude, first.longitude]
    : viewportFallback;

  return (
    <div className="space-y-2">
      <div
        role="region"
        aria-label="Bản đồ điểm an toàn"
        className="relative isolate h-72 overflow-hidden rounded-xl border border-border bg-bg"
      >
        <MapContainer
          center={initialCenter}
          zoom={13}
          scrollWheelZoom={false}
          className="h-full w-full"
        >
          <TileLayer
            attribution="&copy; OpenStreetMap contributors"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            eventHandlers={{
              tileerror: () => setTileError(true),
            }}
          />

          {                                                           }
          <PanToPoint point={selectedPoint} />

          {                                                            }
          {valid.map((location) => (
            <Marker
              key={location.id}
              position={[
                location.location!.latitude,
                location.location!.longitude,
              ]}
              icon={location.id === selectedId ? selectedGreenGpsPin : greenGpsPin}
              zIndexOffset={location.id === selectedId ? 1000 : 0}
              eventHandlers={{
                click: () => onSelect(location.id),
              }}
            >
              <Tooltip>
                {location.name} · Chọn để xem chi tiết
              </Tooltip>
            </Marker>
          ))}
        </MapContainer>

        {demo && (
          <span className="pointer-events-none absolute right-2 top-2 z-[1000] rounded bg-bg px-2 py-1 font-mono text-xs font-bold text-warn">
            DỮ LIỆU MẪU
          </span>
        )}
      </div>

      <p className="text-xs text-muted">
        Ghim GPS xanh lá · Chọn ghim hoặc dòng trong bảng để xem cùng một địa điểm.
      </p>

      {tileError && (
        <p role="status" className="text-xs text-warn">
          Không tải được nền bản đồ; danh sách và tọa độ vẫn sử dụng được.
        </p>
      )}
    </div>
  );
}
