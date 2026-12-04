import { enrichPlacesWithOptionalAi } from "./aiEnricher";
import { GoogleMapsUrlStrategy } from "./strategies/googleMapsStrategy";
import { RawTextStrategy } from "./strategies/rawTextStrategy";
import { SocialMediaStrategy } from "./strategies/socialMediaStrategy";
import { WebArticleStrategy } from "./strategies/webArticleStrategy";
import type { IngestionStrategy } from "./strategies/types";
import type {
  GeocodeResult,
  IngestedPlaceDraft,
  IngestResponse,
} from "@/types/domain";

const STRATEGIES: IngestionStrategy[] = [
  new GoogleMapsUrlStrategy(),
  new SocialMediaStrategy(),
  new WebArticleStrategy(),
  new RawTextStrategy(),
];

function tryParseUrl(input: string): URL | null {
  const trimmed = input.trim();
  if (!/^https?:\/\//i.test(trimmed) || /\s/.test(trimmed)) {
    return null;
  }
  try {
    return new URL(trimmed);
  } catch {
    return null;
  }
}

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    name?: string;
    street?: string;
    housenumber?: string;
    city?: string;
    state?: string;
    country?: string;
  };
}

/**
 * Geocodes a place query via free Photon API (4s timeout, zero API keys).
 */
export async function geocodePlaceWithPhoton(
  query: string
): Promise<GeocodeResult | null> {
  const trimmed = query.trim();
  if (!trimmed) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);

  try {
    const url = new URL("https://photon.komoot.io/api/");
    url.searchParams.set("q", trimmed);
    url.searchParams.set("limit", "1");

    const res = await fetch(url.toString(), {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;

    const data = (await res.json()) as { features?: PhotonFeature[] };
    const feature = data.features?.[0];
    const coords = feature?.geometry?.coordinates;
    if (!coords || coords.length < 2) return null;

    const [lng, lat] = coords;
    const props = feature?.properties ?? {};
    const name = props.name || trimmed;
    const addressParts = [
      props.housenumber && props.street
        ? `${props.housenumber} ${props.street}`
        : props.street,
      props.city,
      props.state,
      props.country,
    ].filter(Boolean);

    return {
      name,
      display_name: [name, ...addressParts].filter(Boolean).join(", "),
      lat,
      lng,
      address: addressParts.join(", ") || null,
      city: props.city ?? null,
      country: props.country ?? null,
      google_maps_url: `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function enrichDraftCoordinates(
  drafts: IngestedPlaceDraft[]
): Promise<IngestedPlaceDraft[]> {
  const toEnrich = drafts.slice(0, 5);
  const rest = drafts.slice(5);

  const enrichedHead = await Promise.all(
    toEnrich.map(async (draft) => {
      if (
        draft.lat !== null &&
        draft.lat !== undefined &&
        draft.lng !== null &&
        draft.lng !== undefined
      ) {
        return draft;
      }
      const query = draft.address
        ? `${draft.title} ${draft.address}`
        : draft.title;
      const geo = await geocodePlaceWithPhoton(query);
      if (!geo) return draft;

      return {
        ...draft,
        lat: geo.lat,
        lng: geo.lng,
        address: draft.address ?? geo.address ?? null,
        google_maps_url: draft.google_maps_url ?? geo.google_maps_url ?? null,
      };
    })
  );

  return [...enrichedHead, ...rest];
}

/**
 * Runs the priority ingestion strategy chain, optional Gemini Flash multi-place
 * extractor, and Photon geocoding enrichment.
 */
export async function ingestInput(params: {
  input: string;
  manualCaption?: string;
}): Promise<IngestResponse> {
  const trimmed = params.input.trim();
  const parsedUrl = tryParseUrl(trimmed);

  for (const strategy of STRATEGIES) {
    if (!strategy.canHandle(trimmed, parsedUrl)) continue;

    const result = await strategy.execute(
      trimmed,
      parsedUrl,
      params.manualCaption
    );
    if (!result.handled || !result.response) continue;

    let drafts = result.response.drafts;

    // Optional AI multi-place extraction when raw text / caption / article text exists
    if (result.rawTextForAi && result.response.status === "success") {
      const aiDrafts = await enrichPlacesWithOptionalAi(
        result.rawTextForAi,
        result.primarySourceLink
      );
      if (aiDrafts && aiDrafts.length > 0) {
        drafts = aiDrafts;
      }
    }

    if (drafts.length > 0) {
      drafts = await enrichDraftCoordinates(drafts);
    }

    return {
      ...result.response,
      drafts,
    };
  }

  return {
    status: "partial",
    platform: "manual",
    hint: "Could not parse input. Enter a place name or paste a valid URL.",
    drafts: [],
  };
}
