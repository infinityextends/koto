import * as cheerio from "cheerio";
import { safeFetch } from "../ssrfGuard";
import {
  estimateDurationByCategory,
  inferCategoryFromText,
  type IngestionStrategy,
  type StrategyResult,
} from "./types";
import type {
  IngestedPlaceDraft,
  SourceLink,
  SourcePlatform,
} from "@/types/domain";

function detectSocialPlatform(url: URL): SourcePlatform | null {
  const host = url.hostname.toLowerCase();
  if (host.includes("instagram.com") || host === "instagr.am") {
    return "instagram";
  }
  if (host.includes("tiktok.com")) {
    return "tiktok";
  }
  if (host.includes("youtube.com") || host === "youtu.be") {
    return "youtube";
  }
  return null;
}

export class SocialMediaStrategy implements IngestionStrategy {
  readonly name = "social_media";

  canHandle(_input: string, parsedUrl: URL | null): boolean {
    return parsedUrl !== null && detectSocialPlatform(parsedUrl) !== null;
  }

  async execute(
    input: string,
    parsedUrl: URL | null,
    manualCaption?: string
  ): Promise<StrategyResult> {
    if (!parsedUrl) return { handled: false };
    const platform = detectSocialPlatform(parsedUrl);
    if (!platform) return { handled: false };

    const preservedUrl = input.trim();
    const sourceLink: SourceLink = {
      url: preservedUrl,
      platform,
      added_at: new Date().toISOString(),
    };

    // If user already supplied a manual caption (e.g. after Instagram partial prompt),
    // treat that caption as primary extraction text while keeping the social link attached.
    if (manualCaption && manualCaption.trim().length > 0) {
      const caption = manualCaption.trim();
      const firstLine = caption.split(/\r?\n/)[0]?.slice(0, 120) || "Saved Place";
      const category = inferCategoryFromText(caption);
      sourceLink.title = firstLine;

      const draft: IngestedPlaceDraft = {
        title: firstLine,
        category,
        estimated_duration_min: estimateDurationByCategory(category),
        notes: caption,
        source_links: [sourceLink],
        tags: [platform],
        confidence: 0.75,
      };

      return {
        handled: true,
        primarySourceLink: sourceLink,
        rawTextForAi: caption,
        response: {
          status: "success",
          platform,
          source_title: firstLine,
          drafts: [draft],
        },
      };
    }

    // YouTube supports free public oEmbed without keys
    if (platform === "youtube") {
      try {
        const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(preservedUrl)}&format=json`;
        const res = await safeFetch(oembedUrl, { maxBytes: 256 * 1024 });
        if (res.status === 200) {
          const data = JSON.parse(res.bodyText) as {
            title?: string;
            author_name?: string;
            thumbnail_url?: string;
          };
          const title = data.title?.trim() || "YouTube Travel Video";
          const category = inferCategoryFromText(title);
          sourceLink.title = title;

          return {
            handled: true,
            primarySourceLink: sourceLink,
            rawTextForAi: `${title} ${data.author_name ?? ""}`.trim(),
            response: {
              status: "success",
              platform: "youtube",
              source_title: title,
              drafts: [
                {
                  title,
                  category,
                  cover_image_url: data.thumbnail_url ?? null,
                  estimated_duration_min: estimateDurationByCategory(category),
                  notes: data.author_name
                    ? `From YouTube channel: ${data.author_name}`
                    : null,
                  source_links: [sourceLink],
                  tags: ["youtube"],
                  confidence: 0.7,
                },
              ],
            },
          };
        }
      } catch {
        // Fall through to graceful partial response
      }
    }

    // Instagram / TikTok: try safeFetch for OpenGraph metadata, but NEVER fail on 403/429/login wall.
    try {
      const res = await safeFetch(preservedUrl);
      if (res.status >= 200 && res.status < 300 && res.bodyText) {
        const $ = cheerio.load(res.bodyText);
        const ogTitle =
          $('meta[property="og:title"]').attr("content")?.trim() ||
          $("title").text().trim();
        const ogDesc = $('meta[property="og:description"]')
          .attr("content")
          ?.trim();
        const ogImage = $('meta[property="og:image"]').attr("content")?.trim();

        const isLoginWall =
          !ogTitle ||
          /login|sign in|instagram|tiktok/i.test(ogTitle) && !ogDesc;

        if (!isLoginWall && (ogDesc || ogTitle)) {
          const combined = [ogTitle, ogDesc].filter(Boolean).join("\n");
          const cleanTitle = (ogTitle || "Saved Social Place").slice(0, 140);
          const category = inferCategoryFromText(combined);
          sourceLink.title = cleanTitle;

          return {
            handled: true,
            primarySourceLink: sourceLink,
            rawTextForAi: combined,
            response: {
              status: "success",
              platform,
              source_title: cleanTitle,
              drafts: [
                {
                  title: cleanTitle,
                  category,
                  cover_image_url: ogImage ?? null,
                  estimated_duration_min: estimateDurationByCategory(category),
                  notes: ogDesc ?? null,
                  source_links: [sourceLink],
                  tags: [platform],
                  confidence: 0.7,
                },
              ],
            },
          };
        }
      }
    } catch {
      // Blocked or timed out — handled gracefully below
    }

    return {
      handled: true,
      primarySourceLink: sourceLink,
      response: {
        status: "partial",
        needsManualCaption: true,
        preservedUrl,
        platform,
        hint: `This ${platform === "instagram" ? "Instagram" : platform === "tiktok" ? "TikTok" : "social"} link blocked automated preview. Paste the caption or search the place name below — your link stays attached.`,
        drafts: [],
      },
    };
  }
}
