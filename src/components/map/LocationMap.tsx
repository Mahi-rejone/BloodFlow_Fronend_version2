"use client";

import { useEffect } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import { MAPBOX_TOKEN } from "@/lib/geocoding";

export type LatLng = { latitude: number; longitude: number };

// Bangladesh, used until a place is chosen.
const BANGLADESH: [number, number] = [23.685, 90.3563];

// An inline SVG pin, so no marker image files have to be bundled.
const pinIcon = L.divIcon({
  className: "",
  iconSize: [32, 42],
  iconAnchor: [16, 42],
  html: `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="42" viewBox="0 0 32 42">
    <path d="M16 0C7.2 0 0 7 0 15.7 0 27.5 16 42 16 42s16-14.5 16-26.3C32 7 24.8 0 16 0z" fill="#dc2626"/>
    <circle cx="16" cy="15.5" r="6" fill="#fff"/></svg>`,
});

const tileProps = MAPBOX_TOKEN
  ? {
      url: `https://api.mapbox.com/styles/v1/mapbox/streets-v12/tiles/{z}/{x}/{y}?access_token=${MAPBOX_TOKEN}`,
      tileSize: 512,
      zoomOffset: -1,
      attribution: "© Mapbox © OpenStreetMap contributors",
    }
  : {
      // Development fallback only. Set NEXT_PUBLIC_MAPBOX_TOKEN for real use.
      url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      attribution: "© OpenStreetMap contributors",
    };

function Recenter({ point }: { point: LatLng | null }) {
  const map = useMap();
  useEffect(() => {
    if (point) {
      map.setView([point.latitude, point.longitude], Math.max(map.getZoom(), 15));
    }
  }, [point?.latitude, point?.longitude, map]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

function ClickToPick({ onPick }: { onPick: (p: LatLng) => void }) {
  useMapEvents({
    click(e) {
      onPick({ latitude: e.latlng.lat, longitude: e.latlng.lng });
    },
  });
  return null;
}

export default function LocationMap({
  value,
  onPick,
  height = 260,
}: {
  value: LatLng | null;
  // Omit for a read-only map.
  onPick?: (p: LatLng) => void;
  height?: number;
}) {
  const center: [number, number] = value
    ? [value.latitude, value.longitude]
    : BANGLADESH;

  return (
    <div
      className="overflow-hidden rounded-lg border border-app-border"
      // Keeps Leaflet's high z-index panes below dropdowns and modals.
      style={{ height, isolation: "isolate" }}
    >
      <MapContainer
        center={center}
        zoom={value ? 15 : 7}
        scrollWheelZoom={Boolean(onPick)}
        style={{ height: "100%", width: "100%" }}
      >
        <TileLayer {...tileProps} />
        <Recenter point={value} />
        {onPick && <ClickToPick onPick={onPick} />}
        {value && (
          <Marker
            position={[value.latitude, value.longitude]}
            icon={pinIcon}
            draggable={Boolean(onPick)}
            eventHandlers={
              onPick
                ? {
                    dragend(e) {
                      const p = (e.target as L.Marker).getLatLng();
                      onPick({ latitude: p.lat, longitude: p.lng });
                    },
                  }
                : undefined
            }
          />
        )}
      </MapContainer>
    </div>
  );
}
