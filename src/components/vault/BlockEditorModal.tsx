"use client";

import { useEffect, useState } from "react";
import {
  Check,
  Clock,
  DollarSign,
  Loader2,
  MapPin,
  Search,
  Tag,
  Ticket,
  X,
} from "lucide-react";
import {
  BOOKING_STATUSES,
  PLACE_CATEGORIES,
  type BookingStatus,
  type GeocodeResult,
  type PlaceCategory,
  type SourceLink,
} from "@/types/domain";
import type { BlockEditorModalProps } from "@/types/contracts";
import { PlacePhotoStrip } from "@/components/photos/PlacePhotoStrip";
import { PlacePhotoUploader } from "@/components/photos/PlacePhotoUploader";
import { SourceLinksList } from "./SourceLinksList";
import { BOOKING_META, CATEGORY_META } from "./categoryStyles";

export function BlockEditorModal({
  block,
  destinations,
  open,
  onOpenChange,
  onSave,
  tripId,
  photos = [],
  onOpenPhotoGallery,
  onPhotosUploaded,
}: BlockEditorModalProps) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<PlaceCategory>("other");
  const [destinationId, setDestinationId] = useState<string>("");
  const [address, setAddress] = useState("");
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [googleMapsUrl, setGoogleMapsUrl] = useState("");
  const [durationMin, setDurationMin] = useState<number>(60);
  const [costAmount, setCostAmount] = useState<string>("");
  const [costCurrency, setCostCurrency] = useState<string>("USD");
  const [openingHours, setOpeningHours] = useState("");
  const [bookingStatus, setBookingStatus] = useState<BookingStatus>("none");
  const [bookingRef, setBookingRef] = useState("");
  const [bookingUrl, setBookingUrl] = useState("");
  const [tagsText, setTagsText] = useState("");
  const [notes, setNotes] = useState("");
  const [sourceLinks, setSourceLinks] = useState<SourceLink[]>([]);

  // Location autocomplete
  const [geoQuery, setGeoQuery] = useState("");
  const [geoResults, setGeoResults] = useState<GeocodeResult[]>([]);
  const [geoLoading, setGeoLoading] = useState(false);

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [uploaderOpen, setUploaderOpen] = useState(false);

  const syncKey = open && block ? `${block.id}:${block.updated_at}` : "";
  const [prevSyncKey, setPrevSyncKey] = useState("");
  if (syncKey && syncKey !== prevSyncKey && block) {
    setPrevSyncKey(syncKey);
    setTitle(block.title);
    setCategory(block.category);
    setDestinationId(block.destination_id ?? "");
    setAddress(block.address ?? "");
    setLat(block.lat);
    setLng(block.lng);
    setGoogleMapsUrl(block.google_maps_url ?? "");
    setDurationMin(block.estimated_duration_min);
    setCostAmount(
      block.cost_amount !== null && block.cost_amount !== undefined
        ? String(block.cost_amount)
        : ""
    );
    setCostCurrency(block.cost_currency || "USD");
    setOpeningHours(block.opening_hours ?? "");
    setBookingStatus(block.booking_status);
    setBookingRef(block.booking_ref ?? "");
    setBookingUrl(block.booking_url ?? "");
    setTagsText((block.tags ?? []).join(", "));
    setNotes(block.notes ?? "");
    setSourceLinks(block.source_links ?? []);
    setGeoQuery("");
    setGeoResults([]);
    setErrorMsg(null);
    setUploaderOpen(false);
  } else if (!open && prevSyncKey !== "") {
    setPrevSyncKey("");
  }

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onOpenChange(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onOpenChange]);

  useEffect(() => {
    const trimmed = geoQuery.trim();
    if (trimmed.length < 2) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setGeoLoading(true);
      try {
        const res = await fetch(
          `/api/geocode?q=${encodeURIComponent(trimmed)}&limit=5`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const data = (await res.json()) as { results?: GeocodeResult[] };
        setGeoResults(data.results ?? []);
      } catch {
        // Ignore aborted or transient lookup errors
      } finally {
        setGeoLoading(false);
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [geoQuery]);

  if (!open || !block) return null;

  const handleSelectGeo = (result: GeocodeResult) => {
    setAddress(result.address || result.display_name);
    setLat(result.lat);
    setLng(result.lng);
    if (result.google_maps_url) {
      setGoogleMapsUrl(result.google_maps_url);
    } else {
      setGoogleMapsUrl(
        `https://www.google.com/maps/search/?api=1&query=${result.lat},${result.lng}`
      );
    }
    setGeoQuery("");
    setGeoResults([]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg("Title is required.");
      return;
    }

    const parsedCost =
      costAmount.trim() === "" ? null : Number.parseFloat(costAmount);
    if (parsedCost !== null && (Number.isNaN(parsedCost) || parsedCost < 0)) {
      setErrorMsg("Cost must be a valid non-negative number.");
      return;
    }

    const tags = tagsText
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 15);

    setSaving(true);
    setErrorMsg(null);
    try {
      await onSave(block.id, {
        title: title.trim(),
        category,
        destination_id: destinationId || null,
        address: address.trim() || null,
        lat,
        lng,
        google_maps_url: googleMapsUrl.trim() || null,
        estimated_duration_min: Math.max(5, Math.min(1440, durationMin || 60)),
        cost_amount: parsedCost,
        cost_currency: (costCurrency.trim() || "USD").toUpperCase(),
        opening_hours: openingHours.trim() || null,
        booking_status: bookingStatus,
        booking_ref: bookingRef.trim() || null,
        booking_url: bookingUrl.trim() || null,
        tags,
        notes: notes.trim() || null,
        source_links: sourceLinks,
      });
      onOpenChange(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to save place details."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1E1C]/35 p-4 backdrop-blur-[2px]"
      onClick={() => onOpenChange(false)}
      role="dialog"
      aria-modal="true"
      aria-labelledby="block-editor-title"
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#DDD8CC] bg-[#FFFFFF] shadow-[0_20px_50px_rgba(31,30,28,0.16)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E8E4DA] bg-[#FAF9F5] px-5 py-3.5">
          <div>
            <h2
              id="block-editor-title"
              className="font-editorial text-lg font-medium text-[#1F1E1C]"
            >
              Edit Place Block
            </h2>
            <p className="text-xs text-[#8C887E]">
              Details, location coordinates, booking &amp; inspiration sources
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close editor"
            className="rounded-full p-1.5 text-[#5C5952] transition-colors hover:bg-[#EFECE3] hover:text-[#1F1E1C]"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        {/* Form Body */}
        <form
          id="block-editor-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-5 py-4 space-y-5"
        >
          {/* Title + Category + City */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-6">
              <label className="mb-1 block text-xs font-medium text-[#5C5952]">
                Place Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] px-3 py-2 text-sm text-[#1F1E1C] focus:border-[#C96442] focus:bg-[#FFFFFF] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="mb-1 block text-xs font-medium text-[#5C5952]">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as PlaceCategory)}
                className="w-full rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] px-2.5 py-2 text-sm text-[#1F1E1C] focus:border-[#C96442] focus:bg-[#FFFFFF] focus:outline-none"
              >
                {PLACE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_META[cat].label}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <label className="mb-1 block text-xs font-medium text-[#5C5952]">
                City / Vault
              </label>
              <select
                value={destinationId}
                onChange={(e) => setDestinationId(e.target.value)}
                className="w-full rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] px-2.5 py-2 text-sm text-[#1F1E1C] focus:border-[#C96442] focus:bg-[#FFFFFF] focus:outline-none"
              >
                <option value="">Trip Inbox</option>
                {destinations.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Location & Geocoding */}
          <div className="rounded-xl border border-[#E8E4DA] bg-[#F7F5EF] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1F1E1C]">
                <MapPin className="h-3.5 w-3.5 text-[#C96442]" strokeWidth={1.5} />
                Location &amp; Coordinates
              </span>
              {lat !== null && lng !== null && (
                <span className="font-tabular rounded-full bg-[#FFFFFF] px-2 py-0.5 text-[11px] text-[#5C5952] border border-[#E8E4DA]">
                  {lat.toFixed(4)}, {lng.toFixed(4)}
                </span>
              )}
            </div>

            {/* Photon / Nominatim search */}
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#8C887E]"
                strokeWidth={1.5}
              />
              <input
                type="text"
                value={geoQuery}
                onChange={(e) => {
                  const val = e.target.value;
                  setGeoQuery(val);
                  if (val.trim().length < 2) {
                    setGeoResults([]);
                  }
                }}
                placeholder="Search Photon / OpenStreetMap to update coordinates..."
                className="w-full rounded-lg border border-[#DDD8CC] bg-[#FFFFFF] pl-8 pr-8 py-1.5 text-xs text-[#1F1E1C] placeholder:text-[#8C887E] focus:border-[#C96442] focus:outline-none"
              />
              {geoLoading && (
                <Loader2 className="absolute right-2.5 top-2 h-3.5 w-3.5 animate-spin text-[#C96442]" />
              )}

              {geoResults.length > 0 && (
                <ul className="absolute z-20 mt-1 max-h-48 w-full overflow-y-auto rounded-xl border border-[#DDD8CC] bg-[#FFFFFF] shadow-lg">
                  {geoResults.map((res, idx) => (
                    <li key={`${res.lat}-${res.lng}-${idx}`}>
                      <button
                        type="button"
                        onClick={() => handleSelectGeo(res)}
                        className="flex w-full items-start gap-2 px-3 py-2 text-left text-xs transition-colors hover:bg-[#EFECE3]"
                      >
                        <MapPin
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C96442]"
                          strokeWidth={1.5}
                        />
                        <div className="min-w-0">
                          <div className="font-medium text-[#1F1E1C] truncate">
                            {res.name}
                          </div>
                          <div className="text-[11px] text-[#8C887E] truncate">
                            {res.display_name}
                          </div>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Formatted address"
                className="rounded-lg border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1.5 text-xs text-[#1F1E1C] placeholder:text-[#8C887E] focus:border-[#C96442] focus:outline-none"
              />
              <input
                type="url"
                value={googleMapsUrl}
                onChange={(e) => setGoogleMapsUrl(e.target.value)}
                placeholder="Google Maps URL"
                className="rounded-lg border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1.5 text-xs text-[#1F1E1C] placeholder:text-[#8C887E] focus:border-[#C96442] focus:outline-none"
              />
            </div>
          </div>

          {/* Utilities: Duration, Cost, Currency, Opening Hours */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 flex items-center gap-1 text-xs font-medium text-[#5C5952]">
                <Clock className="h-3 w-3" strokeWidth={1.5} />
                Duration (min)
              </label>
              <input
                type="number"
                min={5}
                max={1440}
                step={5}
                value={durationMin}
                onChange={(e) => setDurationMin(Number(e.target.value))}
                className="font-tabular w-full rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] px-2.5 py-1.5 text-sm text-[#1F1E1C] focus:border-[#C96442] focus:bg-[#FFFFFF] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1 text-xs font-medium text-[#5C5952]">
                <DollarSign className="h-3 w-3" strokeWidth={1.5} />
                Est. Cost
              </label>
              <input
                type="number"
                min={0}
                step="any"
                value={costAmount}
                onChange={(e) => setCostAmount(e.target.value)}
                placeholder="0"
                className="font-tabular w-full rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] px-2.5 py-1.5 text-sm text-[#1F1E1C] focus:border-[#C96442] focus:bg-[#FFFFFF] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#5C5952]">
                Currency
              </label>
              <input
                type="text"
                maxLength={6}
                value={costCurrency}
                onChange={(e) => setCostCurrency(e.target.value.toUpperCase())}
                className="font-tabular w-full rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] px-2.5 py-1.5 text-sm uppercase text-[#1F1E1C] focus:border-[#C96442] focus:bg-[#FFFFFF] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#5C5952]">
                Opening Hours
              </label>
              <input
                type="text"
                value={openingHours}
                onChange={(e) => setOpeningHours(e.target.value)}
                placeholder="09:00–18:00"
                className="w-full rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] px-2.5 py-1.5 text-sm text-[#1F1E1C] placeholder:text-[#8C887E] focus:border-[#C96442] focus:bg-[#FFFFFF] focus:outline-none"
              />
            </div>
          </div>

          {/* Booking Status, Ref & URL */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 flex items-center gap-1 text-xs font-medium text-[#5C5952]">
                <Ticket className="h-3 w-3" strokeWidth={1.5} />
                Booking Status
              </label>
              <select
                value={bookingStatus}
                onChange={(e) =>
                  setBookingStatus(e.target.value as BookingStatus)
                }
                className="w-full rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] px-2.5 py-1.5 text-sm text-[#1F1E1C] focus:border-[#C96442] focus:bg-[#FFFFFF] focus:outline-none"
              >
                {BOOKING_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {BOOKING_META[status].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#5C5952]">
                Confirmation Ref
              </label>
              <input
                type="text"
                value={bookingRef}
                onChange={(e) => setBookingRef(e.target.value)}
                placeholder="#ABC123"
                className="font-tabular w-full rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] px-2.5 py-1.5 text-sm text-[#1F1E1C] placeholder:text-[#8C887E] focus:border-[#C96442] focus:bg-[#FFFFFF] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#5C5952]">
                Booking / Ticket URL
              </label>
              <input
                type="url"
                value={bookingUrl}
                onChange={(e) => setBookingUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] px-2.5 py-1.5 text-sm text-[#1F1E1C] placeholder:text-[#8C887E] focus:border-[#C96442] focus:bg-[#FFFFFF] focus:outline-none"
              />
            </div>
          </div>

          {/* Tags */}
          <div>
            <label className="mb-1 flex items-center gap-1 text-xs font-medium text-[#5C5952]">
              <Tag className="h-3 w-3" strokeWidth={1.5} />
              Tags (comma-separated)
            </label>
            <input
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="ramen, cash-only, sunset, reservation"
              className="w-full rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] px-3 py-1.5 text-sm text-[#1F1E1C] placeholder:text-[#8C887E] focus:border-[#C96442] focus:bg-[#FFFFFF] focus:outline-none"
            />
          </div>

          {/* Notes */}
          <div>
            <label className="mb-1 block text-xs font-medium text-[#5C5952]">
              Notes &amp; Tips
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="What to order, best entrance, insider tips..."
              className="w-full rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] px-3 py-2 text-sm text-[#1F1E1C] placeholder:text-[#8C887E] focus:border-[#C96442] focus:bg-[#FFFFFF] focus:outline-none"
            />
          </div>

          {/* Place Photos */}
          {tripId && block && (
            <div className="rounded-xl border border-[#E8E4DA] bg-[#F7F5EF] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#5C5952]">
                  Place Photos {photos.length > 0 ? `(${photos.length})` : ""}
                </span>
                <PlacePhotoStrip
                  photos={photos}
                  onOpenGallery={(photoId) => {
                    onOpenChange(false);
                    onOpenPhotoGallery?.(photoId);
                  }}
                  onQuickUpload={() => setUploaderOpen((v) => !v)}
                />
              </div>

              {uploaderOpen && (
                <PlacePhotoUploader
                  tripId={tripId}
                  destinationId={destinationId || null}
                  placeBlockId={block.id}
                  onUploaded={(uploaded) => {
                    onPhotosUploaded?.(uploaded);
                    setUploaderOpen(false);
                  }}
                />
              )}
            </div>
          )}

          {/* Source Links */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#5C5952]">
              Source Inspiration Links
            </label>
            <SourceLinksList
              links={sourceLinks}
              editable
              onChange={setSourceLinks}
            />
          </div>

          {errorMsg && (
            <p className="rounded-xl bg-[#FDF0E6] px-3 py-2 text-xs text-[#A34E24]">
              {errorMsg}
            </p>
          )}
        </form>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-[#E8E4DA] bg-[#FAF9F5] px-5 py-3">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded-full border border-[#DDD8CC] bg-[#FFFFFF] px-4 py-1.5 text-xs font-medium text-[#5C5952] transition-colors hover:bg-[#EFECE3] hover:text-[#1F1E1C]"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="block-editor-form"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#C96442] px-4 py-1.5 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#B55434] disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Check className="h-3.5 w-3.5" strokeWidth={1.75} />
            )}
            Save Changes
          </button>
        </div>
      </div>
    </div>
  );
}
