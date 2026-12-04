import { NextResponse } from "next/server";
import { GeocodeQuerySchema } from "@/types/contracts";
import type { GeocodeResult } from "@/types/domain";
import { errorResponse, requireAuthenticatedUser } from "../_utils";

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    name?: string;
    housenumber?: string;
    street?: string;
    city?: string;
    state?: string;
    country?: string;
  };
}

interface NominatimItem {
  display_name?: string;
  lat?: string;
  lon?: string;
  name?: string;
  address?: {
    city?: string;
    town?: string;
    country?: string;
  };
}

async function fetchPhoton(
  q: string,
  limit: number,
  lat?: number,
  lng?: number
): Promise<GeocodeResult[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);

  try {
    const url = new URL("https://photon.komoot.io/api/");
    url.searchParams.set("q", q);
    url.searchParams.set("limit", String(limit));
    if (lat !== undefined && lng !== undefined) {
      url.searchParams.set("lat", String(lat));
      url.searchParams.set("lon", String(lng));
    }

    const res = await fetch(url.toString(), {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return [];

    const data = (await res.json()) as { features?: PhotonFeature[] };
    const features = data.features ?? [];

    return features
      .map((f): GeocodeResult | null => {
        const coords = f.geometry?.coordinates;
        if (!coords || coords.length < 2) return null;
        const [resLng, resLat] = coords;
        const props = f.properties ?? {};
        const name = props.name || q;
        const addrParts = [
          props.housenumber && props.street
            ? `${props.housenumber} ${props.street}`
            : props.street,
          props.city,
          props.state,
          props.country,
        ].filter(Boolean);

        return {
          name,
          display_name: [name, ...addrParts].filter(Boolean).join(", "),
          lat: resLat,
          lng: resLng,
          address: addrParts.join(", ") || null,
          city: props.city ?? null,
          country: props.country ?? null,
          google_maps_url: `https://www.google.com/maps/search/?api=1&query=${resLat},${resLng}`,
        };
      })
      .filter((r): r is GeocodeResult => r !== null);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function fetchNominatim(
  q: string,
  limit: number
): Promise<GeocodeResult[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);

  try {
    const url = new URL("https://nominatim.openstreetmap.org/search");
    url.searchParams.set("q", q);
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("addressdetails", "1");
    url.searchParams.set("limit", String(limit));

    const res = await fetch(url.toString(), {
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "User-Agent": "KotoTravelPlanner/1.0 (+https://koto.app)",
      },
    });
    if (!res.ok) return [];

    const items = (await res.json()) as NominatimItem[];
    return items
      .map((item): GeocodeResult | null => {
        const lat = Number(item.lat);
        const lng = Number(item.lon);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
        const displayName = item.display_name || q;
        const name = item.name || displayName.split(",")[0]?.trim() || q;
        return {
          name,
          display_name: displayName,
          lat,
          lng,
          address: displayName,
          city: item.address?.city ?? item.address?.town ?? null,
          country: item.address?.country ?? null,
          google_maps_url: `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`,
        };
      })
      .filter((r): r is GeocodeResult => r !== null);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const parsed = GeocodeQuerySchema.safeParse({
      q: searchParams.get("q"),
      lat: searchParams.get("lat") ?? undefined,
      lng: searchParams.get("lng") ?? undefined,
      limit: searchParams.get("limit") ?? undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid geocode query", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { q, lat, lng, limit } = parsed.data;
    let results = await fetchPhoton(q, limit, lat, lng);
    if (results.length === 0) {
      results = await fetchNominatim(q, limit);
    }

    return NextResponse.json({ results });
  } catch (err) {
    return errorResponse(err);
  }
}
