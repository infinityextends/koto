"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  Check,
  CheckSquare,
  Globe,
  Link2,
  Loader2,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Square,
  X,
} from "lucide-react";
import {
  PLACE_CATEGORIES,
  type GeocodeResult,
  type IngestResponse,
  type IngestedPlaceDraft,
  type PlaceCategory,
} from "@/types/domain";
import type { QuickIngestBarProps } from "@/types/contracts";
import { CATEGORY_META } from "./categoryStyles";

function looksLikeUrl(text: string): boolean {
  const trimmed = text.trim();
  return /^https?:\/\/\S+$/i.test(trimmed);
}

function isMultiLineOrLongText(text: string): boolean {
  return text.includes("\n") || text.trim().length > 90;
}

export function QuickIngestBar({
  tripId,
  destinations,
  defaultDestinationId = null,
  open: controlledOpen,
  onOpenChange,
  onSaveDrafts,
  onSelectGeocode,
}: QuickIngestBarProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = controlledOpen ?? internalOpen;
  const setOpen = (next: boolean) => {
    setInternalOpen(next);
    onOpenChange?.(next);
  };

  const [input, setInput] = useState("");
  const [destinationId, setDestinationId] = useState<string>(
    defaultDestinationId ?? ""
  );

  // Geocode live search
  const [geoResults, setGeoResults] = useState<GeocodeResult[]>([]);
  const [geoLoading, setGeoLoading] = useState(false);

  // Ingest state
  const [ingesting, setIngesting] = useState(false);
  const [ingestResponse, setIngestResponse] = useState<IngestResponse | null>(
    null
  );
  const [drafts, setDrafts] = useState<IngestedPlaceDraft[]>([]);
  const [selectedDraftIndices, setSelectedDraftIndices] = useState<Set<number>>(
    new Set()
  );

  // Instagram / partial fallback state
  const [manualCaption, setManualCaption] = useState("");
  const [manualTitle, setManualTitle] = useState("");
  const [manualCategory, setManualCategory] = useState<PlaceCategory>("other");

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const [prevDefaultDestId, setPrevDefaultDestId] = useState(defaultDestinationId);
  if (defaultDestinationId !== prevDefaultDestId) {
    setPrevDefaultDestId(defaultDestinationId);
    setDestinationId(defaultDestinationId ?? "");
  }

  // Global Cmd+K / Ctrl+K shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(!isOpen);
      } else if (e.key === "Escape" && isOpen) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  });

  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);
    if (!isOpen) {
      setErrorMsg(null);
    }
  }

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isOpen]);

  const inputMode = useMemo(() => {
    const trimmed = input.trim();
    if (!trimmed) return "empty" as const;
    if (looksLikeUrl(trimmed)) return "url" as const;
    if (isMultiLineOrLongText(trimmed)) return "text" as const;
    return "search" as const;
  }, [input]);

  const visibleGeoResults =
    isOpen && inputMode === "search" && input.trim().length >= 2
      ? geoResults
      : [];

  // Debounced geocode when typing a place search
  useEffect(() => {
    if (!isOpen || inputMode !== "search") {
      return;
    }
    const q = input.trim();
    if (q.length < 2) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setGeoLoading(true);
      try {
        const res = await fetch(
          `/api/geocode?q=${encodeURIComponent(q)}&limit=6`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const data = (await res.json()) as { results?: GeocodeResult[] };
        setGeoResults(data.results ?? []);
      } catch {
        // Ignore aborted or transient errors
      } finally {
        setGeoLoading(false);
      }
    }, 280);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [input, inputMode, isOpen]);

  const runIngest = async (captionOverride?: string) => {
    const trimmed = input.trim();
    if (!trimmed) return;
    setIngesting(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/ingest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input: trimmed,
          tripId,
          destinationId: destinationId || null,
          ...(captionOverride ? { manualCaption: captionOverride } : {}),
        }),
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(errBody.error || "Could not ingest this link or text.");
      }
      const data = (await res.json()) as IngestResponse;
      setIngestResponse(data);
      setDrafts(data.drafts ?? []);
      setSelectedDraftIndices(
        new Set((data.drafts ?? []).map((_, idx) => idx))
      );
      if (data.needsManualCaption && data.drafts?.[0]) {
        setManualTitle(data.drafts[0].title || "");
        setManualCategory(data.drafts[0].category || "other");
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to extract places."
      );
    } finally {
      setIngesting(false);
    }
  };

  const handleSelectGeocodeResult = async (result: GeocodeResult) => {
    setSaving(true);
    setErrorMsg(null);
    try {
      if (onSelectGeocode) {
        await onSelectGeocode(result, destinationId || null);
      } else {
        await onSaveDrafts(
          [
            {
              title: result.name,
              category: result.category ?? "other",
              address: result.address ?? result.display_name,
              lat: result.lat,
              lng: result.lng,
              google_maps_url:
                result.google_maps_url ??
                `https://www.google.com/maps/search/?api=1&query=${result.lat},${result.lng}`,
              estimated_duration_min: 60,
              source_links: [],
              tags: [],
            },
          ],
          destinationId || null
        );
      }
      resetAndClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to add place.");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSelectedDrafts = async () => {
    const toSave = drafts.filter((_, idx) => selectedDraftIndices.has(idx));
    if (toSave.length === 0) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      await onSaveDrafts(toSave, destinationId || null);
      resetAndClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to save drafts to vault."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveManualInstagramDraft = async () => {
    if (!ingestResponse?.preservedUrl) return;
    const title = manualTitle.trim() || "Saved Instagram Spot";
    const draft: IngestedPlaceDraft = {
      title,
      category: manualCategory,
      estimated_duration_min: 60,
      notes: manualCaption.trim() || null,
      source_links: [
        {
          url: ingestResponse.preservedUrl,
          platform: ingestResponse.platform ?? "instagram",
          title: "Original Reel / Post",
          added_at: new Date().toISOString(),
        },
      ],
      tags: ["instagram"],
    };
    setSaving(true);
    setErrorMsg(null);
    try {
      await onSaveDrafts([draft], destinationId || null);
      resetAndClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to save Instagram place."
      );
    } finally {
      setSaving(false);
    }
  };

  const resetAndClose = () => {
    setInput("");
    setGeoResults([]);
    setIngestResponse(null);
    setDrafts([]);
    setSelectedDraftIndices(new Set());
    setManualCaption("");
    setManualTitle("");
    setManualCategory("other");
    setErrorMsg(null);
    setOpen(false);
  };

  const toggleDraft = (idx: number) => {
    setSelectedDraftIndices((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const updateDraftField = (
    idx: number,
    patch: Partial<IngestedPlaceDraft>
  ) => {
    setDrafts((prev) =>
      prev.map((d, i) => (i === idx ? { ...d, ...patch } : d))
    );
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#1F1E1C]/35 px-4 pt-16 sm:pt-24 backdrop-blur-[2px]"
      onClick={resetAndClose}
      role="dialog"
      aria-modal="true"
      aria-label="Quick Ingest & Place Search"
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[#DDD8CC] bg-[#FFFFFF] shadow-[0_24px_60px_rgba(31,30,28,0.18)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between border-b border-[#E8E4DA] bg-[#FAF9F5] px-4 py-2.5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#C96442]" strokeWidth={1.5} />
            <span className="text-xs font-medium text-[#1F1E1C]">
              Quick Ingest to Place Vault
            </span>
            <span className="hidden sm:inline-block rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-1.5 py-0.5 font-tabular text-[10px] text-[#8C887E]">
              ⌘K
            </span>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={destinationId}
              onChange={(e) => setDestinationId(e.target.value)}
              aria-label="Target city or inbox"
              className="rounded-full border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1 text-xs text-[#1F1E1C] focus:border-[#C96442] focus:outline-none"
            >
              <option value="">Trip Inbox</option>
              {destinations.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={resetAndClose}
              aria-label="Close quick ingest"
              className="rounded-full p-1 text-[#5C5952] hover:bg-[#EFECE3] hover:text-[#1F1E1C]"
            >
              <X className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>
        </div>

        {/* Input area */}
        <div className="p-4 space-y-3">
          <div className="relative">
            <textarea
              ref={inputRef}
              rows={inputMode === "text" ? 3 : 2}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                if (ingestResponse) {
                  setIngestResponse(null);
                  setDrafts([]);
                }
              }}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  (inputMode === "url" || e.metaKey || e.ctrlKey)
                ) {
                  e.preventDefault();
                  void runIngest();
                }
              }}
              placeholder="Paste a Google Maps link, Instagram Reel, blog article, list of places, or type a place name..."
              className="w-full resize-none rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] px-3.5 py-2.5 text-sm text-[#1F1E1C] placeholder:text-[#8C887E] focus:border-[#C96442] focus:bg-[#FFFFFF] focus:outline-none"
            />
          </div>

          {/* Action bar based on detected mode */}
          {inputMode !== "empty" && !ingestResponse && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] text-[#8C887E]">
                {inputMode === "url" ? (
                  <>
                    <Link2 className="h-3.5 w-3.5 text-[#C96442]" />
                    <span>URL detected — extract place details &amp; link</span>
                  </>
                ) : inputMode === "text" ? (
                  <>
                    <Globe className="h-3.5 w-3.5 text-[#C96442]" />
                    <span>Text notes detected — parse into place blocks</span>
                  </>
                ) : (
                  <>
                    <Search className="h-3.5 w-3.5 text-[#C96442]" />
                    <span>Searching Photon / OpenStreetMap...</span>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() => void runIngest()}
                disabled={ingesting}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#C96442] px-3.5 py-1.5 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#B55434] disabled:opacity-60"
              >
                {ingesting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" strokeWidth={1.5} />
                )}
                {inputMode === "search" ? "Parse as Text" : "Extract Places"}
              </button>
            </div>
          )}

          {/* Live Geocode Results */}
          {inputMode === "search" && !ingestResponse && (
            <div className="space-y-1">
              {geoLoading && visibleGeoResults.length === 0 && (
                <div className="flex items-center gap-2 px-2 py-3 text-xs text-[#8C887E]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#C96442]" />
                  Searching places...
                </div>
              )}
              {visibleGeoResults.length > 0 && (
                <ul className="max-h-64 divide-y divide-[#E8E4DA] overflow-y-auto rounded-xl border border-[#E8E4DA] bg-[#FAF9F5]">
                  {visibleGeoResults.map((res, idx) => (
                    <li key={`${res.lat}-${res.lng}-${idx}`}>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleSelectGeocodeResult(res)}
                        className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-[#EFECE3]"
                      >
                        <div className="flex min-w-0 items-start gap-2.5">
                          <MapPin
                            className="mt-0.5 h-4 w-4 shrink-0 text-[#C96442]"
                            strokeWidth={1.5}
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-[#1F1E1C]">
                              {res.name}
                            </p>
                            <p className="truncate text-xs text-[#8C887E]">
                              {res.display_name}
                            </p>
                          </div>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1 text-[11px] font-medium text-[#1F1E1C]">
                          <Plus className="h-3 w-3" />
                          Vault
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Graceful Instagram / Social Partial Fallback */}
          {ingestResponse?.needsManualCaption && (
            <div className="rounded-xl border border-[#EAD7B7] bg-[#FDF5E6] p-3.5 space-y-3">
              <div className="flex items-start gap-2.5">
                <Camera
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#94621D]"
                  strokeWidth={1.5}
                />
                <div className="space-y-1 text-xs">
                  <p className="font-medium text-[#1F1E1C]">
                    Instagram limited automated preview — your link is safely
                    preserved!
                  </p>
                  <p className="text-[#5C5952]">
                    {ingestResponse.hint ||
                      "Paste the Reel caption below to extract places automatically, or name the spot directly."}
                  </p>
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-[#E8E4DA] bg-[#FFFFFF] p-3">
                <label className="block text-[11px] font-medium text-[#5C5952]">
                  Option A: Paste Reel caption &amp; extract places
                </label>
                <textarea
                  rows={2}
                  value={manualCaption}
                  onChange={(e) => setManualCaption(e.target.value)}
                  placeholder="Paste caption or location names from the Reel..."
                  className="w-full rounded-lg border border-[#DDD8CC] bg-[#FAF9F5] px-2.5 py-1.5 text-xs text-[#1F1E1C] focus:border-[#C96442] focus:outline-none"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={!manualCaption.trim() || ingesting}
                    onClick={() => void runIngest(manualCaption)}
                    className="inline-flex items-center gap-1 rounded-full bg-[#F4F2EC] border border-[#DDD8CC] px-3 py-1 text-xs font-medium text-[#1F1E1C] hover:bg-[#EFECE3] disabled:opacity-50"
                  >
                    {ingesting && (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    )}
                    Extract from Caption
                  </button>
                </div>

                <div className="border-t border-[#E8E4DA] pt-2.5 space-y-2">
                  <label className="block text-[11px] font-medium text-[#5C5952]">
                    Option B: Save directly with preserved link
                  </label>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      value={manualTitle}
                      onChange={(e) => setManualTitle(e.target.value)}
                      placeholder="Place name (e.g. Afuri Ramen Harajuku)"
                      className="flex-1 rounded-lg border border-[#DDD8CC] bg-[#FAF9F5] px-2.5 py-1.5 text-xs text-[#1F1E1C] focus:border-[#C96442] focus:outline-none"
                    />
                    <select
                      value={manualCategory}
                      onChange={(e) =>
                        setManualCategory(e.target.value as PlaceCategory)
                      }
                      className="rounded-lg border border-[#DDD8CC] bg-[#FAF9F5] px-2 py-1.5 text-xs text-[#1F1E1C]"
                    >
                      {PLACE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {CATEGORY_META[c].label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSaveManualInstagramDraft()}
                      className="inline-flex items-center justify-center gap-1 rounded-full bg-[#C96442] px-3.5 py-1.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#B55434]"
                    >
                      Save to Vault
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Extracted Multi-Place Draft Checklist */}
          {drafts.length > 0 && !ingestResponse?.needsManualCaption && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-[#1F1E1C]">
                  Extracted {drafts.length}{" "}
                  {drafts.length === 1 ? "place" : "places"} — select to save
                  to Vault
                </p>
                <span className="font-tabular text-[11px] text-[#8C887E]">
                  {selectedDraftIndices.size} selected
                </span>
              </div>

              <ul className="max-h-64 space-y-2 overflow-y-auto pr-1">
                {drafts.map((draft, idx) => {
                  const checked = selectedDraftIndices.has(idx);
                  return (
                    <li
                      key={`${draft.title}-${idx}`}
                      className={`rounded-xl border p-2.5 transition-colors ${
                        checked
                          ? "border-[#C96442]/50 bg-[#FAF9F5]"
                          : "border-[#E8E4DA] bg-[#FFFFFF] opacity-65"
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <button
                          type="button"
                          onClick={() => toggleDraft(idx)}
                          aria-label={`Toggle ${draft.title}`}
                          className="mt-1 text-[#C96442]"
                        >
                          {checked ? (
                            <CheckSquare className="h-4 w-4" strokeWidth={1.75} />
                          ) : (
                            <Square className="h-4 w-4 text-[#8C887E]" strokeWidth={1.5} />
                          )}
                        </button>

                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              value={draft.title}
                              onChange={(e) =>
                                updateDraftField(idx, { title: e.target.value })
                              }
                              className="min-w-[160px] flex-1 rounded-lg border border-transparent bg-transparent px-1.5 py-0.5 text-sm font-medium text-[#1F1E1C] focus:border-[#DDD8CC] focus:bg-[#FFFFFF] focus:outline-none"
                            />
                            <select
                              value={draft.category}
                              onChange={(e) =>
                                updateDraftField(idx, {
                                  category: e.target.value as PlaceCategory,
                                })
                              }
                              className="rounded-full border border-[#E8E4DA] bg-[#FFFFFF] px-2 py-0.5 text-[11px] text-[#5C5952]"
                            >
                              {PLACE_CATEGORIES.map((cat) => (
                                <option key={cat} value={cat}>
                                  {CATEGORY_META[cat].label}
                                </option>
                              ))}
                            </select>
                          </div>

                          {(draft.address || draft.notes) && (
                            <p className="truncate text-xs text-[#8C887E]">
                              {draft.address || draft.notes}
                            </p>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setIngestResponse(null);
                    setDrafts([]);
                  }}
                  className="rounded-full border border-[#DDD8CC] px-3.5 py-1.5 text-xs font-medium text-[#5C5952] hover:bg-[#EFECE3]"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={selectedDraftIndices.size === 0 || saving}
                  onClick={() => void handleSaveSelectedDrafts()}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#C96442] px-4 py-1.5 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#B55434] disabled:opacity-60"
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Check className="h-3.5 w-3.5" strokeWidth={1.75} />
                  )}
                  Add {selectedDraftIndices.size} to Vault
                </button>
              </div>
            </div>
          )}

          {errorMsg && (
            <p className="rounded-xl bg-[#FDF0E6] px-3 py-2 text-xs text-[#A34E24]">
              {errorMsg}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
