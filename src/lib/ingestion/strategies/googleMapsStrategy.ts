import { safeFetch } from "../ssrfGuard";
import {
  estimateDurationByCategory,
  inferCategoryFromText,
  type IngestionStrategy,
  type StrategyResult,
} from "./types";
import type { IngestedPlaceDraft, SourceLink } from "@/types/domain";

function isGoogleMapsUrl(url: URL): boolean {
  const host = url.hostname.toLowerCase();
  return (
    host === "maps.app.goo.gl" ||
    (host === "goo.gl" && url.pathname.startsWith("/maps")) ||
    host.includes("google.") && (url.pathname.startsWith("/maps") || host.startsWith("maps.google."))
  );
}

export function parseGoogleMapsCoordinates(
  urlStr: string
): { lat: number; lng: number } | null {
  // Match !3d<lat>!4d<lng> (actual pin coordinates)
  const bangMatch = /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/.exec(urlStr);
  if (bangMatch) {
    return { lat: Number(bangMatch[1]), lng: Number(bangMatch[2]) };
  }

  // Match @lat,lng
  const atMatch = /@(-?\d+\.\d+),(-?\d+\.\d+)/.exec(urlStr);
  if (atMatch) {
    return { lat: Number(atMatch[1]), lng: Number(atMatch[2]) };
  }

  // Match ?q=lat,lng or ?ll=lat,lng
  try {
    const parsed = new URL(urlStr);
    const q = parsed.searchParams.get("q") ?? parsed.searchParams.get("ll") ?? parsed.searchParams.get("query");
    if (q) {
      const coordMatch = /^(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)$/.exec(q.trim());
      if (coordMatch) {
        return { lat: Number(coordMatch[1]), lng: Number(coordMatch[2]) };
      }
    }
  } catch {
    // ignore malformed URL
  }

  return null;
}

export function parseGoogleMapsTitle(urlStr: string): string | null {
  try {
    const parsed = new URL(urlStr);
    const placeMatch = /\/maps\/place\/([^/]+)/.exec(parsed.pathname);
    if (placeMatch?.[1]) {
      return decodeURIComponent(placeMatch[1].replace(/\+/g, " ")).trim();
    }
    const q = parsed.searchParams.get("q") ?? parsed.searchParams.get("query");
    if (q && !/^-?\d+\.\d+\s*,\s*-?\d+\.\d+$/.test(q.trim())) {
      return q.trim();
    }
  } catch {
    // ignore
  }
  return null;
}

export class GoogleMapsUrlStrategy implements IngestionStrategy {
  readonly name = "google_maps";

  canHandle(_input: string, parsedUrl: URL | null): boolean {
    return parsedUrl !== null && isGoogleMapsUrl(parsedUrl);
  }

  async execute(
    input: string,
    parsedUrl: URL | null
  ): Promise<StrategyResult> {
    if (!parsedUrl) return { handled: false };

    let resolvedUrl = parsedUrl.toString();
    const host = parsedUrl.hostname.toLowerCase();

    // Expand short goo.gl / maps.app.goo.gl links through ssrfGuard
    if (host === "maps.app.goo.gl" || host === "goo.gl") {
      try {
        const res = await safeFetch(resolvedUrl, { maxBytes: 512 * 1024 });
        resolvedUrl = res.url;
      } catch {
        // Keep original URL if expansion fails
      }
    }

    const coords = parseGoogleMapsCoordinates(resolvedUrl);
    const title = parseGoogleMapsTitle(resolvedUrl) ?? "Pinned Google Maps Place";
    const category = inferCategoryFromText(title);

    const sourceLink: SourceLink = {
      url: input.trim(),
      platform: "google_maps",
      title,
      added_at: new Date().toISOString(),
    };

    const draft: IngestedPlaceDraft = {
      title,
      category,
      lat: coords?.lat ?? null,
      lng: coords?.lng ?? null,
      google_maps_url: resolvedUrl,
      estimated_duration_min: estimateDurationByCategory(category),
      source_links: [sourceLink],
      tags: [],
      confidence: coords ? 0.95 : 0.7,
    };

    return {
      handled: true,
      primarySourceLink: sourceLink,
      response: {
        status: "success",
        platform: "google_maps",
        source_title: title,
        drafts: [draft],
      },
    };
  }
}
