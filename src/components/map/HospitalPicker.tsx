"use client";

import { useEffect, useRef, useState } from "react";
import { Input, Spin } from "antd";
import { SearchOutlined, EnvironmentOutlined } from "@ant-design/icons";
import LocationMap, { type LatLng } from "./LocationMap";
import { reversePlace, searchPlaces, type Place } from "@/lib/geocoding";

type Props = {
  // Injected by antd's Form.Item.
  value?: LatLng | null;
  onChange?: (value: LatLng) => void;
  // Called with the hospital name and area whenever they become known.
  onPlace?: (place: Partial<Place>) => void;
};

export default function HospitalPicker({ value, onChange, onPlace }: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const skipNextSearch = useRef(false);

  // Results from an older, longer query must not linger once it is cleared.
  const visibleResults = query.trim().length >= 3 ? results : [];

  // Debounced search as the user types.
  useEffect(() => {
    if (skipNextSearch.current) {
      skipNextSearch.current = false;
      return;
    }
    if (query.trim().length < 3) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      setError("");
      try {
        const found = await searchPlaces(
          query,
          controller.signal,
          value ?? undefined,
        );
        setResults(found);
        setOpen(true);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setError("Search isn't available right now. Drop a pin on the map instead.");
        }
      } finally {
        setSearching(false);
      }
    }, 400);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]); // eslint-disable-line react-hooks/exhaustive-deps

  const choose = (place: Place) => {
    skipNextSearch.current = true;
    setQuery(place.name);
    setOpen(false);
    onChange?.({ latitude: place.latitude, longitude: place.longitude });
    onPlace?.({
      name: place.name,
      state: place.state,
      district: place.district,
      town: place.town,
      address: place.address,
    });
  };

  // The user clicked or dragged the pin: keep the area fields in step.
  const pick = async (point: LatLng) => {
    onChange?.(point);
    try {
      const area = await reversePlace(point.latitude, point.longitude);
      if (Object.keys(area).length > 0) onPlace?.(area);
    } catch {
      /* the pin is still set; the user can type the address */
    }
  };

  return (
    <div className="space-y-2">
      <div className="relative">
        <Input
          allowClear
          prefix={<SearchOutlined />}
          suffix={searching ? <Spin size="small" /> : null}
          placeholder="Search hospital name and area, e.g. Square Hospital Dhaka"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => visibleResults.length > 0 && setOpen(true)}
        />
        {open && visibleResults.length > 0 && (
          <ul className="absolute left-0 right-0 top-full z-1000 mt-1 max-h-60 overflow-auto rounded-lg border border-app-border bg-white shadow-lg">
            {visibleResults.map((place) => (
              <li key={place.id}>
                <button
                  type="button"
                  onClick={() => choose(place)}
                  className="flex w-full items-start gap-2 px-3 py-2 text-left text-sm hover:bg-red-50"
                >
                  <EnvironmentOutlined className="mt-1 text-app-primary" />
                  <span>
                    <span className="block font-medium">{place.name}</span>
                    <span className="block text-xs text-app-text-light">
                      {place.fullAddress}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}

      <LocationMap value={value ?? null} onPick={pick} />

      <p className="text-xs text-app-text-light">
        {value
          ? "Drag the pin or tap the map to fine-tune the exact entrance."
          : "Search above or tap the map to mark the hospital."}
      </p>
    </div>
  );
}
