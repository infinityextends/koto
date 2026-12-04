import type {
  GeoJsonLineString,
  TransitEstimateResult,
  TransitMode,
} from "@/types/domain";

const EARTH_RADIUS_M = 6_371_000;
export const URBAN_DISTANCE_FACTOR = 1.3;

/**
 * Average fallback speeds in km/h for all 12 supported transport modes.
 */
export const MODE_SPEEDS_KMH: Record<TransitMode, number> = {
  walk: 4.5,
  bike: 15,
  tram: 18,
  bus: 22,
  metro: 30,
  taxi: 32,
  drive: 38,
  train: 55,
  ferry: 28,
  shinkansen: 220,
  flight: 750,
  other: 25,
};

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Computes great-circle Haversine distance in meters between two coordinates.
 */
export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_M * c;
}

/**
 * Estimates fallback transit distance & duration using Haversine * 1.3x urban factor
 * and mode-specific average speeds.
 */
export function estimateFallbackTransit(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number,
  mode: TransitMode
): TransitEstimateResult {
  const straightMeters = haversineDistanceMeters(
    fromLat,
    fromLng,
    toLat,
    toLng
  );
  const distance_m = Math.round(straightMeters * URBAN_DISTANCE_FACTOR);
  const speedKmh = MODE_SPEEDS_KMH[mode] ?? MODE_SPEEDS_KMH.other;
  const duration_min =
    distance_m === 0
      ? 0
      : Math.max(1, Math.round(((distance_m / 1000) / speedKmh) * 60));

  const route_geojson: GeoJsonLineString = {
    type: "LineString",
    coordinates: [
      [roundCoord(fromLng, 5), roundCoord(fromLat, 5)],
      [roundCoord(toLng, 5), roundCoord(toLat, 5)],
    ],
  };

  return {
    distance_m,
    duration_min,
    route_geojson,
    is_estimated_fallback: true,
    cached: false,
  };
}

/**
 * Rounds coordinates to 4 decimal places (~11m precision) for transit_route_cache keys.
 */
export function buildRouteCacheKey(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number,
  mode: TransitMode
): string {
  return `${mode}:${fromLat.toFixed(4)},${fromLng.toFixed(4)}->${toLat.toFixed(4)},${toLng.toFixed(4)}`;
}

export function roundCoord(value: number, decimals = 5): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/**
 * Simplifies and rounds a LineString coordinate array to 5 decimal places
 * to keep Supabase Free Tier storage minimal.
 */
export function simplifyCoordinates(
  coords: [number, number][],
  maxPoints = 60
): [number, number][] {
  if (coords.length <= 2) {
    return coords.map(([lng, lat]) => [roundCoord(lng, 5), roundCoord(lat, 5)]);
  }

  const sampled: [number, number][] = [];
  if (coords.length <= maxPoints) {
    for (const [lng, lat] of coords) {
      sampled.push([roundCoord(lng, 5), roundCoord(lat, 5)]);
    }
    return sampled;
  }

  const step = (coords.length - 1) / (maxPoints - 1);
  for (let i = 0; i < maxPoints - 1; i++) {
    const [lng, lat] = coords[Math.round(i * step)];
    sampled.push([roundCoord(lng, 5), roundCoord(lat, 5)]);
  }
  const [lastLng, lastLat] = coords[coords.length - 1];
  sampled.push([roundCoord(lastLng, 5), roundCoord(lastLat, 5)]);
  return sampled;
}

function mapToGoogleTravelMode(
  mode?: TransitMode
): "walking" | "bicycling" | "driving" | "transit" {
  switch (mode) {
    case "walk":
      return "walking";
    case "bike":
      return "bicycling";
    case "drive":
    case "taxi":
      return "driving";
    default:
      return "transit";
  }
}

/**
 * Builds a zero-API-key Google Maps live directions deep link.
 */
export function buildGoogleMapsDirectionsUrl(params: {
  fromLat?: number | null;
  fromLng?: number | null;
  toLat?: number | null;
  toLng?: number | null;
  fromLabel?: string | null;
  toLabel?: string | null;
  mode?: TransitMode;
}): string {
  const url = new URL("https://www.google.com/maps/dir/");
  url.searchParams.set("api", "1");

  if (
    params.fromLat !== null &&
    params.fromLat !== undefined &&
    params.fromLng !== null &&
    params.fromLng !== undefined
  ) {
    url.searchParams.set("origin", `${params.fromLat},${params.fromLng}`);
  } else if (params.fromLabel) {
    url.searchParams.set("origin", params.fromLabel);
  }

  if (
    params.toLat !== null &&
    params.toLat !== undefined &&
    params.toLng !== null &&
    params.toLng !== undefined
  ) {
    url.searchParams.set("destination", `${params.toLat},${params.toLng}`);
  } else if (params.toLabel) {
    url.searchParams.set("destination", params.toLabel);
  }

  url.searchParams.set("travelmode", mapToGoogleTravelMode(params.mode));
  return url.toString();
}
