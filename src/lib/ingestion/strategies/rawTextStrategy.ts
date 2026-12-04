import {
  estimateDurationByCategory,
  inferCategoryFromText,
  type IngestionStrategy,
  type StrategyResult,
} from "./types";
import type { IngestedPlaceDraft } from "@/types/domain";

export class RawTextStrategy implements IngestionStrategy {
  readonly name = "raw_text";

  canHandle(input: string, parsedUrl: URL | null): boolean {
    return parsedUrl === null && input.trim().length > 0;
  }

  async execute(input: string): Promise<StrategyResult> {
    const lines = input
      .split(/\r?\n/)
      .map((line) => line.replace(/^\s*(?:[-*•]+|\d+[.)])\s*/, "").trim())
      .filter((line) => line.length >= 2);

    const drafts: IngestedPlaceDraft[] = lines.slice(0, 15).map((line) => {
      const [rawTitle, ...rest] = line.split(/\s+[—–-]\s+|\s*:\s+/);
      const title = (rawTitle || line).trim().slice(0, 160);
      const notes = rest.length > 0 ? rest.join(" — ").trim() : null;
      const category = inferCategoryFromText(line);

      return {
        title,
        category,
        estimated_duration_min: estimateDurationByCategory(category),
        notes,
        source_links: [],
        tags: [],
        confidence: 0.65,
      };
    });

    return {
      handled: true,
      rawTextForAi: input.trim(),
      response: {
        status: drafts.length > 0 ? "success" : "partial",
        platform: "manual",
        drafts,
      },
    };
  }
}
