// Place search and reverse lookup for the hospital picker.
//
// Search: Photon (photon.komoot.io), built on OpenStreetMap, made for
//         search-as-you-type. No API key.
// Pin lookup: Nominatim (nominatim.openstreetmap.org). No API key.
//
// Both are free public services with fair-use limits, which is fine for a
// project this size. For heavy production traffic, swap in a paid or
// self-hosted geocoder by changing only the two functions below.
//
// NEXT_PUBLIC_MAPBOX_TOKEN is optional and only gives nicer map tiles.

export const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
export const hasMapbox = Boolean(MAPBOX_TOKEN);

export type Place = {
  id: string;
  name: string;
  fullAddress: string;
  latitude: number;
  longitude: number;
  state?: string;
  district?: string;
  town?: string;
  address?: string;
};

// minLon,minLat,maxLon,maxLat around Bangladesh
const BD_BBOX = "88.0,20.55,92.75,26.65";

const HEALTH_VALUES = new Set(["hospital", "clinic", "doctors", "healthcare"]);

// "Dhaka District" -> "Dhaka"
const clean = (v?: string) =>
  v?.replace(/\b(district|division|zila|zilla)\b/gi, "").trim() || undefined;

const join = (parts: Array<string | undefined>) =>
  parts.filter((p): p is string => Boolean(p && p.trim())).join(", ");

// --- Search (Photon) --------------------------------------------------------

type PhotonFeature = {
  geometry?: { coordinates?: unknown };
  properties?: {
    osm_id?: number;
    osm_type?: string;
    osm_value?: string;
    name?: string;
    housenumber?: string;
    street?: string;
    district?: string;
    locality?: string;
    city?: string;
    county?: string;
    state?: string;
    postcode?: string;
    countrycode?: string;
  };
};

const fromPhoton = (f: PhotonFeature): (Place & { health: boolean }) | null => {
  const coords = f?.geometry?.coordinates;
  const p = f?.properties;
  if (!p || !Array.isArray(coords) || coords.length < 2) return null;
  if (p.countrycode && p.countrycode.toUpperCase() !== "BD") return null;

  const [longitude, latitude] = coords as number[];
  const street = [p.housenumber, p.street].filter(Boolean).join(" ") || undefined;
  const area = p.district ?? p.locality;
  const city = p.city ?? p.county;
  const address = join([street, area, city, p.postcode]);
  const name = p.name ?? street ?? area ?? city ?? "Unnamed place";

  return {
    id: `${p.osm_type ?? "x"}${p.osm_id ?? `${longitude},${latitude}`}`,
    name,
    fullAddress: join([p.name, street, area, city]),
    latitude,
    longitude,
    state: p.state,
    district: clean(p.county ?? p.city),
    town: area ?? p.city ?? p.county,
    address: address || undefined,
    health: HEALTH_VALUES.has(p.osm_value ?? ""),
  };
};

/**
 * Searches places in Bangladesh by name, e.g. "Square Hospital Dhaka" or
 * "Dhaka Medical College". Hospitals and clinics are listed first.
 */
export async function searchPlaces(
  query: string,
  signal?: AbortSignal,
  near?: { latitude: number; longitude: number },
): Promise<Place[]> {
  if (query.trim().length < 3) return [];

  const params = new URLSearchParams({
    q: query.trim(),
    limit: "12",
    lang: "en",
    bbox: BD_BBOX,
  });
  if (near) {
    params.set("lat", String(near.latitude));
    params.set("lon", String(near.longitude));
  }

  const res = await fetch(`https://photon.komoot.io/api/?${params}`, { signal });
  if (!res.ok) throw new Error("Place search failed");
  const json = await res.json();

  const seen = new Set<string>();
  const places = ((json.features ?? []) as PhotonFeature[])
    .map(fromPhoton)
    .filter((p): p is Place & { health: boolean } => {
      if (!p || seen.has(p.id)) return false;
      seen.add(p.id);
      return true;
    });

  // Stable sort: health places first, otherwise keep Photon's relevance order.
  places.sort((a, b) => Number(b.health) - Number(a.health));
  return places.slice(0, 6).map(({ health, ...place }) => {
    void health;
    return place;
  });
}

// --- Pin lookup (Nominatim) -------------------------------------------------

type NominatimReverse = {
  name?: string;
  type?: string;
  display_name?: string;
  address?: Record<string, string | undefined>;
};

/** Looks up the area and address for a pin the user dropped or dragged. */
export async function reversePlace(
  latitude: number,
  longitude: number,
  signal?: AbortSignal,
): Promise<Partial<Place>> {
  const params = new URLSearchParams({
    format: "jsonv2",
    lat: String(latitude),
    lon: String(longitude),
    zoom: "18",
    addressdetails: "1",
    "accept-language": "en",
  });
  const res = await fetch(
    `https://nominatim.openstreetmap.org/reverse?${params}`,
    { signal },
  );
  if (!res.ok) return {};
  const json = (await res.json()) as NominatimReverse;
  const a = json.address;
  if (!a) return {};

  const road = [a.house_number, a.road].filter(Boolean).join(" ") || undefined;
  const area = a.suburb ?? a.neighbourhood ?? a.city_district;
  const city = a.city ?? a.town ?? a.village;
  const address =
    join([road, area, city]) ||
    json.display_name?.replace(/,\s*Bangladesh$/i, "");

  return {
    // Only when the pin landed on a hospital/clinic building.
    ...(json.name && HEALTH_VALUES.has(json.type ?? "")
      ? { name: json.name }
      : {}),
    state: a.state,
    district: clean(a.state_district ?? a.county ?? city),
    town: area ?? city ?? a.county,
    address,
  };
}
