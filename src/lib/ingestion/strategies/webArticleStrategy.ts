import { Readability } from "@mozilla/readability";
import * as cheerio from "cheerio";
import { parseHTML } from "linkedom";
import { safeFetch } from "../ssrfGuard";
import {
  estimateDurationByCategory,
  inferCategoryFromText,
  type IngestionStrategy,
  type StrategyResult,
} from "./types";
import type { IngestedPlaceDraft, SourceLink } from "@/types/domain";

export class WebArticleStrategy implements IngestionStrategy {
  readonly name = "web_article";

  canHandle(_input: string, parsedUrl: URL | null): boolean {
    return (
      parsedUrl !== null &&
      (parsedUrl.protocol === "http:" || parsedUrl.protocol === "https:")
    );
  }

  async execute(
    input: string,
    parsedUrl: URL | null
  ): Promise<StrategyResult> {
    if (!parsedUrl) return { handled: false };

    const targetUrl = parsedUrl.toString();
    const res = await safeFetch(targetUrl);

    if (res.status < 200 || res.status >= 400 || !res.bodyText) {
      const sourceLink: SourceLink = {
        url: input.trim(),
        platform: "article",
        added_at: new Date().toISOString(),
      };
      return {
        handled: true,
        primarySourceLink: sourceLink,
        response: {
          status: "partial",
          needsManualCaption: true,
          preservedUrl: input.trim(),
          platform: "article",
          hint: `The site returned HTTP ${res.status}. Paste the place names or excerpt below to extract blocks.`,
          drafts: [],
        },
      };
    }

    const $ = cheerio.load(res.bodyText);
    const ogTitle = $('meta[property="og:title"]').attr("content")?.trim();
    const ogImage = $('meta[property="og:image"]').attr("content")?.trim();
    const ogDesc = $('meta[property="og:description"]').attr("content")?.trim();

    let articleTitle = ogTitle || $("title").text().trim() || parsedUrl.hostname;
    let articleText = ogDesc || "";

    try {
      const { document } = parseHTML(res.bodyText);
      const reader = new Readability(document as unknown as Document);
      const parsed = reader.parse();
      if (parsed) {
        if (parsed.title) articleTitle = parsed.title.trim();
        if (parsed.textContent) {
          articleText = parsed.textContent.replace(/\s+/g, " ").trim();
        }
      }
    } catch {
      // Fallback to cheerio meta tags
    }

    const sourceLink: SourceLink = {
      url: res.url,
      platform: "article",
      title: articleTitle.slice(0, 200),
      added_at: new Date().toISOString(),
    };

    const category = inferCategoryFromText(`${articleTitle} ${articleText.slice(0, 500)}`);
    const draft: IngestedPlaceDraft = {
      title: articleTitle.slice(0, 180),
      category,
      cover_image_url: ogImage ?? null,
      estimated_duration_min: estimateDurationByCategory(category),
      notes: (ogDesc || articleText.slice(0, 320)) || null,
      source_links: [sourceLink],
      tags: ["article"],
      confidence: 0.65,
    };

    return {
      handled: true,
      primarySourceLink: sourceLink,
      rawTextForAi: `${articleTitle}\n${articleText.slice(0, 6000)}`,
      response: {
        status: "success",
        platform: "article",
        source_title: articleTitle,
        drafts: [draft],
      },
    };
  }
}
