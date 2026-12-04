import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import {
  estimateDurationByCategory,
  inferCategoryFromText,
} from "./strategies/types";
import {
  PLACE_CATEGORIES,
  type IngestedPlaceDraft,
  type SourceLink,
} from "@/types/domain";

const AiExtractedPlacesSchema = z.object({
  places: z
    .array(
      z.object({
        title: z.string().min(1).max(180),
        category: z.enum(PLACE_CATEGORIES).default("other"),
        city_or_area: z.string().max(120).nullable().optional(),
        estimated_duration_min: z.number().int().min(10).max(600).optional(),
        notes: z.string().max(500).nullable().optional(),
        tags: z.array(z.string().max(32)).max(6).optional(),
      })
    )
    .max(15),
});

/**
 * Deterministic fallback extractor when GEMINI_API_KEY is not configured
 * or if the optional AI call fails.
 */
export function extractPlacesDeterministically(
  rawText: string,
  primarySourceLink?: SourceLink
): IngestedPlaceDraft[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-*•]+|\d+[.)])\s*/, "").trim())
    .filter((line) => line.length >= 3 && line.length <= 220);

  if (lines.length === 0) return [];

  return lines.slice(0, 10).map((line) => {
    const [rawTitle, ...rest] = line.split(/\s+[—–-]\s+|\s*:\s+/);
    const title = (rawTitle || line).trim().slice(0, 160);
    const category = inferCategoryFromText(line);
    return {
      title,
      category,
      estimated_duration_min: estimateDurationByCategory(category),
      notes: rest.length > 0 ? rest.join(" — ").trim() : null,
      source_links: primarySourceLink ? [primarySourceLink] : [],
      tags: [],
      confidence: 0.6,
    };
  });
}

/**
 * Optional Gemini Flash multi-place extractor.
 * Active ONLY when process.env.GEMINI_API_KEY is present; 100% functional without it.
 */
export async function enrichPlacesWithOptionalAi(
  rawText: string,
  primarySourceLink?: SourceLink
): Promise<IngestedPlaceDraft[] | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || rawText.trim().length < 10) {
    return null;
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const prompt = [
      "Extract distinct physical travel places (restaurants, cafes, shrines, museums, hotels, shops, viewpoints, neighborhoods) from the following travel text.",
      "Return strictly JSON matching { places: [{ title, category, city_or_area, estimated_duration_min, notes, tags }] }.",
      `Allowed categories: ${PLACE_CATEGORIES.join(", ")}.`,
      "Text:",
      rawText.slice(0, 6000),
    ].join("\n\n");

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });

    const jsonText = response.text?.trim();
    if (!jsonText) return null;

    const parsed = AiExtractedPlacesSchema.safeParse(JSON.parse(jsonText));
    if (!parsed.success || parsed.data.places.length === 0) {
      return null;
    }

    return parsed.data.places.map((place) => ({
      title: place.title.trim(),
      category: place.category,
      address: place.city_or_area ?? null,
      estimated_duration_min:
        place.estimated_duration_min ??
        estimateDurationByCategory(place.category),
      notes: place.notes ?? null,
      source_links: primarySourceLink ? [primarySourceLink] : [],
      tags: place.tags ?? [],
      confidence: 0.85,
    }));
  } catch {
    return null;
  }
}
