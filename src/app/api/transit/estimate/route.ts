import { NextResponse } from "next/server";
import {
  buildRouteCacheKey,
  estimateFallbackTransit,
  simplifyCoordinates,
} from "@/lib/domain/geoUtils";
import {
  getCachedTransitRoute,
  saveCachedTransitRoute,
  updateTransitSegment,
} from "@/lib/repositories/timelineRepository";
import { TransitEstimateRequestSchema } from "@/types/contracts";
import type {
  GeoJsonLineString,
  TransitEstimateResult,
  TransitMode,
} from "@/types/domain";
import {
  errorResponse,
  parseJsonBody,
  requireAuthenticatedUser,
} from "../../_utils";

function mapModeToOsrmProfile(mode: TransitMode): "foot" | "bike" | "driving" | null {
  switch (mode) {
    case "walk":
      return "foot";
    case "bike":
      return "bike";
    case "drive":
    case "taxi":
    case "bus":
      return "driving";
    default:
      return null;
  }
}

async function queryOsrm(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number,
  profile: "foot" | "bike" | "driving"
): Promise<TransitEstimateResult | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);

  try {
    const url = `https://router.project-osrm.org/route/v1/${profile}/${fromLng},${fromLat};${toLng},${toLat}?overview=full&geometries=geojson`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;

    const data = (await res.json()) as {
      code?: string;
      routes?: Array<{
        distance?: number;
        duration?: number;
        geometry?: { type?: string; coordinates?: [number, number][] };
      }>;
    };

    const route = data.routes?.[0];
    if (data.code !== "Ok" || !route) return null;

    const distance_m = Math.round(route.distance ?? 0);
    const duration_min =
      distance_m === 0 ? 0 : Math.max(1, Math.round((route.duration ?? 0) / 60));

    const coords = route.geometry?.coordinates;
    const route_geojson: GeoJsonLineString | null =
      coords && coords.length >= 2
        ? {
            type: "LineString",
            coordinates: simplifyCoordinates(coords),
          }
        : null;

    return {
      distance_m,
      duration_min,
      route_geojson,
      is_estimated_fallback: false,
      cached: false,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request, TransitEstimateRequestSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const {
      fromLat,
      fromLng,
      toLat,
      toLng,
      mode = "walk",
      segmentId,
    } = parsed.data;
    const cacheKey = buildRouteCacheKey(fromLat, fromLng, toLat, toLng, mode);

    // 1. Check Postgres cache
    const cached = await getCachedTransitRoute(auth.supabase, cacheKey);
    if (cached) {
      const result: TransitEstimateResult = {
        distance_m: cached.distance_m,
        duration_min: cached.duration_min,
        route_geojson: cached.route_geojson,
        is_estimated_fallback: false,
        cached: true,
      };
      if (segmentId) {
        await updateTransitSegment(auth.supabase, segmentId, {
          distance_m: result.distance_m,
          duration_min: result.duration_min,
          route_geojson: result.route_geojson,
        }).catch(() => {});
      }
      return NextResponse.json(result);
    }

    // 2. Try free OSRM for road/foot/bike modes
    const osrmProfile = mapModeToOsrmProfile(mode);
    let estimate: TransitEstimateResult | null = null;
    if (osrmProfile) {
      estimate = await queryOsrm(fromLat, fromLng, toLat, toLng, osrmProfile);
    }

    // 3. Cache OSRM result in Postgres (5-decimal simplified GeoJSON)
    if (estimate) {
      await saveCachedTransitRoute(auth.supabase, {
        cache_key: cacheKey,
        distance_m: estimate.distance_m,
        duration_min: estimate.duration_min,
        route_geojson: estimate.route_geojson,
      }).catch(() => {});
    } else {
      // 4. Haversine x 1.3x urban factor fallback
      estimate = estimateFallbackTransit(fromLat, fromLng, toLat, toLng, mode);
    }

    if (segmentId) {
      await updateTransitSegment(auth.supabase, segmentId, {
        distance_m: estimate.distance_m,
        duration_min: estimate.duration_min,
        route_geojson: estimate.route_geojson,
      }).catch(() => {});
    }

    return NextResponse.json(estimate);
  } catch (err) {
    return errorResponse(err);
  }
}
