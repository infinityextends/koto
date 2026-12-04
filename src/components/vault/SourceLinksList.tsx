"use client";

import { useState } from "react";
import {
  BookOpen,
  Camera,
  ExternalLink,
  Film,
  Globe,
  Link2,
  MapPin,
  Plus,
  Trash2,
  Youtube,
} from "lucide-react";
import {
  SOURCE_PLATFORMS,
  type SourceLink,
  type SourcePlatform,
} from "@/types/domain";
import type { SourceLinksListProps } from "@/types/contracts";

export function detectSourcePlatform(url: string): SourcePlatform {
  const lower = url.toLowerCase();
  if (
    lower.includes("maps.google.") ||
    lower.includes("google.com/maps") ||
    lower.includes("maps.app.goo.gl") ||
    lower.includes("goo.gl/maps")
  ) {
    return "google_maps";
  }
  if (lower.includes("instagram.com") || lower.includes("instagr.am")) {
    return "instagram";
  }
  if (lower.includes("tiktok.com")) {
    return "tiktok";
  }
  if (lower.includes("youtube.com") || lower.includes("youtu.be")) {
    return "youtube";
  }
  if (lower.startsWith("http://") || lower.startsWith("https://")) {
    return "article";
  }
  return "other";
}

export function getPlatformMeta(platform: SourcePlatform) {
  switch (platform) {
    case "google_maps":
      return {
        label: "Google Maps",
        bg: "bg-[#EBF2EE]",
        text: "text-[#38664D]",
        Icon: MapPin,
      };
    case "instagram":
      return {
        label: "Instagram",
        bg: "bg-[#F8EEF3]",
        text: "text-[#8C4468]",
        Icon: Camera,
      };
    case "tiktok":
      return {
        label: "TikTok",
        bg: "bg-[#F1EDF7]",
        text: "text-[#5A4580]",
        Icon: Film,
      };
    case "youtube":
      return {
        label: "YouTube",
        bg: "bg-[#FDF0E6]",
        text: "text-[#A34E24]",
        Icon: Youtube,
      };
    case "article":
      return {
        label: "Article",
        bg: "bg-[#EDF3F5]",
        text: "text-[#3B6073]",
        Icon: BookOpen,
      };
    case "manual":
      return {
        label: "Note",
        bg: "bg-[#F7F5EF]",
        text: "text-[#5C5952]",
        Icon: Link2,
      };
    default:
      return {
        label: "Link",
        bg: "bg-[#F7F5EF]",
        text: "text-[#5C5952]",
        Icon: Globe,
      };
  }
}

export function SourceLinksList({
  links,
  editable = false,
  onChange,
}: SourceLinksListProps) {
  const [urlInput, setUrlInput] = useState("");
  const [titleInput, setTitleInput] = useState("");
  const [noteInput, setNoteInput] = useState("");
  const [platformInput, setPlatformInput] =
    useState<SourcePlatform>("article");
  const [urlError, setUrlError] = useState<string | null>(null);

  const handleUrlChange = (val: string) => {
    setUrlInput(val);
    setUrlError(null);
    if (val.trim()) {
      setPlatformInput(detectSourcePlatform(val.trim()));
    }
  };

  const handleAdd = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setUrlError("Paste a URL first.");
      return;
    }
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        setUrlError("Only http:// or https:// links are supported.");
        return;
      }
    } catch {
      setUrlError("Please enter a valid URL (including https://).");
      return;
    }

    const nextLink: SourceLink = {
      url: trimmed,
      platform: platformInput,
      title: titleInput.trim() || null,
      note: noteInput.trim() || null,
      added_at: new Date().toISOString(),
    };

    onChange?.([...links, nextLink]);
    setUrlInput("");
    setTitleInput("");
    setNoteInput("");
    setPlatformInput("article");
    setUrlError(null);
  };

  const handleRemove = (index: number) => {
    onChange?.(links.filter((_, idx) => idx !== index));
  };

  return (
    <div className="space-y-2.5">
      {links.length === 0 ? (
        <p className="text-xs text-[#8C887E] italic">
          No source inspiration links attached yet.
        </p>
      ) : (
        <ul className="space-y-1.5">
          {links.map((link, idx) => {
            const meta = getPlatformMeta(link.platform);
            const Icon = meta.Icon;
            let hostname = link.url;
            try {
              hostname = new URL(link.url).hostname.replace(/^www\./, "");
            } catch {
              hostname = link.url;
            }

            return (
              <li
                key={`${link.url}-${idx}`}
                className="group flex items-start justify-between gap-2 rounded-xl border border-[#E8E4DA] bg-[#F7F5EF] px-2.5 py-2 transition-colors hover:border-[#DDD8CC]"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${meta.bg} ${meta.text}`}
                    >
                      <Icon className="h-3 w-3" strokeWidth={1.5} />
                      {meta.label}
                    </span>
                    <a
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-w-0 items-center gap-1 truncate text-xs font-medium text-[#1F1E1C] hover:text-[#C96442] hover:underline"
                    >
                      <span className="truncate">
                        {link.title || hostname}
                      </span>
                      <ExternalLink
                        className="h-3 w-3 shrink-0 text-[#8C887E]"
                        strokeWidth={1.5}
                      />
                    </a>
                  </div>
                  {link.note && (
                    <p className="text-[11px] leading-relaxed text-[#5C5952]">
                      {link.note}
                    </p>
                  )}
                </div>

                {editable && (
                  <button
                    type="button"
                    onClick={() => handleRemove(idx)}
                    aria-label="Remove source link"
                    className="rounded-lg p-1 text-[#8C887E] transition-colors hover:bg-[#EFECE3] hover:text-[#A34E24]"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {editable && (
        <div className="rounded-xl border border-dashed border-[#DDD8CC] bg-[#FAF9F5] p-2.5 space-y-2">
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="url"
              value={urlInput}
              onChange={(e) => handleUrlChange(e.target.value)}
              placeholder="https://instagram.com/reel/... or article URL"
              className="flex-1 rounded-lg border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1.5 text-xs text-[#1F1E1C] placeholder:text-[#8C887E] focus:border-[#C96442] focus:outline-none"
            />
            <select
              value={platformInput}
              onChange={(e) =>
                setPlatformInput(e.target.value as SourcePlatform)
              }
              aria-label="Source platform"
              className="rounded-lg border border-[#DDD8CC] bg-[#FFFFFF] px-2 py-1.5 text-xs text-[#1F1E1C] focus:border-[#C96442] focus:outline-none"
            >
              {SOURCE_PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {getPlatformMeta(p).label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              placeholder="Short label (optional, e.g. Ramen Reel)"
              className="flex-1 rounded-lg border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1.5 text-xs text-[#1F1E1C] placeholder:text-[#8C887E] focus:border-[#C96442] focus:outline-none"
            />
            <input
              type="text"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Note (e.g. Order the yuzu shio)"
              className="flex-1 rounded-lg border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1.5 text-xs text-[#1F1E1C] placeholder:text-[#8C887E] focus:border-[#C96442] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleAdd}
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#F4F2EC] px-3 py-1.5 text-xs font-medium text-[#1F1E1C] border border-[#DDD8CC] transition-colors hover:bg-[#EFECE3]"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
              Add link
            </button>
          </div>
          {urlError && (
            <p className="text-[11px] text-[#A34E24]">{urlError}</p>
          )}
        </div>
      )}
    </div>
  );
}
