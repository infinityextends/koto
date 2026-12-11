"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Image as ImageIcon,
  MapPin,
  RefreshCw,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Button, Card, EmptyState, Select, toast } from "@/components/ui";
import { buildPhotoMediaUrl } from "./PlacePhotoStrip";
import { PlacePhotoUploader } from "./PlacePhotoUploader";
import type { TripPhoto, TripPhotoGalleryProps } from "@/types/contracts";

type FilterMode = "all" | "city" | "day" | "place";

export function TripPhotoGallery({
  tripId,
  destinations,
  placeBlocks,
  photos,
  readOnly = false,
  shareToken,
  onPhotosChanged,
  onJumpToBlock,
}: TripPhotoGalleryProps) {
  const [filterMode, setFilterMode] = useState<FilterMode>("all");
  const [selectedCityId, setSelectedCityId] = useState<string>("");
  const [selectedDayId, setSelectedDayId] = useState<string>("");
  const [selectedPlaceId, setSelectedPlaceId] = useState<string>("");

  const [showUploader, setShowUploader] = useState(false);
  const [uploadPlaceId, setUploadPlaceId] = useState<string>("");
  const [syncing, setSyncing] = useState(false);

  const [lightboxPhotoId, setLightboxPhotoId] = useState<string | null>(null);
  const [captionDraft, setCaptionDraft] = useState("");
  const [savingMeta, setSavingMeta] = useState(false);

  const allDays = useMemo(
    () =>
      destinations.flatMap((dest) =>
        dest.days.map((day) => ({
          ...day,
          destinationName: dest.name,
        }))
      ),
    [destinations]
  );

  const placeById = useMemo(
    () => new Map(placeBlocks.map((b) => [b.id, b])),
    [placeBlocks]
  );
  const dayById = useMemo(
    () => new Map(allDays.map((d) => [d.id, d])),
    [allDays]
  );
  const destById = useMemo(
    () => new Map(destinations.map((d) => [d.id, d])),
    [destinations]
  );

  const filteredPhotos = useMemo(() => {
    if (filterMode === "city" && selectedCityId) {
      return photos.filter((p) => p.destination_id === selectedCityId);
    }
    if (filterMode === "day" && selectedDayId) {
      return photos.filter((p) => p.day_id === selectedDayId);
    }
    if (filterMode === "place" && selectedPlaceId) {
      return photos.filter((p) => p.place_block_id === selectedPlaceId);
    }
    return photos;
  }, [filterMode, photos, selectedCityId, selectedDayId, selectedPlaceId]);

  const lightboxIndex = useMemo(
    () =>
      lightboxPhotoId
        ? filteredPhotos.findIndex((p) => p.id === lightboxPhotoId)
        : -1,
    [filteredPhotos, lightboxPhotoId]
  );

  const lightboxPhoto: TripPhoto | null =
    lightboxIndex >= 0 ? filteredPhotos[lightboxIndex] : null;

  const currentLightboxKey = lightboxPhoto ? `${lightboxPhoto.id}:${lightboxPhoto.caption ?? ""}` : "";
  const [prevLightboxKey, setPrevLightboxKey] = useState("");
  if (currentLightboxKey && currentLightboxKey !== prevLightboxKey && lightboxPhoto) {
    setPrevLightboxKey(currentLightboxKey);
    setCaptionDraft(lightboxPhoto.caption ?? "");
  } else if (!currentLightboxKey && prevLightboxKey !== "") {
    setPrevLightboxKey("");
  }

  useEffect(() => {
    if (!lightboxPhotoId) return;

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLightboxPhotoId(null);
      } else if (e.key === "ArrowLeft" && lightboxIndex > 0) {
        setLightboxPhotoId(filteredPhotos[lightboxIndex - 1].id);
      } else if (
        e.key === "ArrowRight" &&
        lightboxIndex >= 0 &&
        lightboxIndex < filteredPhotos.length - 1
      ) {
        setLightboxPhotoId(filteredPhotos[lightboxIndex + 1].id);
      }
    };

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [filteredPhotos, lightboxIndex, lightboxPhotoId]);

  const handleSync = useCallback(async () => {
    setSyncing(true);
    try {
      const res = await fetch("/api/photos/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tripId,
          destinationId:
            filterMode === "city" && selectedCityId ? selectedCityId : null,
          placeBlockId:
            filterMode === "place" && selectedPlaceId ? selectedPlaceId : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          variant: "error",
          title: "Drive sync failed",
          description: data.error ?? "Please verify your Google Drive connection.",
        });
        return;
      }
      toast({
        variant: "success",
        title: "Synced with Google Drive",
        description:
          data.syncedCount > 0
            ? `Imported ${data.syncedCount} photo${
                data.syncedCount > 1 ? "s" : ""
              } from Drive.`
            : "Your gallery is already up to date.",
      });
      onPhotosChanged?.();
    } catch {
      toast({ variant: "error", title: "Could not sync with Google Drive" });
    } finally {
      setSyncing(false);
    }
  }, [filterMode, onPhotosChanged, selectedCityId, selectedPlaceId, tripId]);

  const handleSaveCaption = async () => {
    if (!lightboxPhoto) return;
    setSavingMeta(true);
    try {
      const res = await fetch(`/api/photos/${lightboxPhoto.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ caption: captionDraft.trim() || null }),
      });
      if (!res.ok) {
        toast({ variant: "error", title: "Failed to save caption" });
        return;
      }
      toast({ variant: "success", title: "Caption updated" });
      onPhotosChanged?.();
    } finally {
      setSavingMeta(false);
    }
  };

  const handleSetCover = async (photo: TripPhoto) => {
    setSavingMeta(true);
    try {
      const res = await fetch(`/api/photos/${photo.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_cover: true }),
      });
      if (!res.ok) {
        toast({ variant: "error", title: "Failed to set cover photo" });
        return;
      }
      toast({ variant: "success", title: "Trip cover photo updated" });
      onPhotosChanged?.();
    } finally {
      setSavingMeta(false);
    }
  };

  const handleDelete = async (photo: TripPhoto) => {
    setSavingMeta(true);
    try {
      const res = await fetch(`/api/photos/${photo.id}`, { method: "DELETE" });
      if (!res.ok) {
        toast({ variant: "error", title: "Failed to delete photo" });
        return;
      }
      toast({ variant: "default", title: "Photo removed from gallery" });
      setLightboxPhotoId(null);
      onPhotosChanged?.();
    } finally {
      setSavingMeta(false);
    }
  };

  const uploadTargetBlock = uploadPlaceId ? placeById.get(uploadPlaceId) : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 rounded-[12px] border border-[#E8E4DA] bg-[#F4F2EC] p-1">
          {(
            [
              ["all", "All Photos"],
              ["city", "By City"],
              ["day", "By Day"],
              ["place", "By Place Block"],
            ] as Array<[FilterMode, string]>
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => setFilterMode(mode)}
              className={`rounded-[9px] px-3 py-1.5 text-xs font-medium transition-colors ${
                filterMode === mode
                  ? "bg-[#FFFFFF] text-[#1F1E1C] shadow-[0_1px_2px_rgba(31,30,28,0.06)]"
                  : "text-[#5C5952] hover:text-[#1F1E1C]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {!readOnly ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              loading={syncing}
              onClick={handleSync}
              iconLeft={<RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} />}
            >
              Sync from Drive
            </Button>
            <Button
              size="sm"
              onClick={() => setShowUploader((v) => !v)}
              iconLeft={<Upload className="h-3.5 w-3.5" strokeWidth={1.5} />}
            >
              {showUploader ? "Hide Uploader" : "Upload Photos"}
            </Button>
          </div>
        ) : null}
      </div>

      {filterMode === "city" ? (
        <div className="max-w-xs">
          <Select
            label="Filter by City"
            value={selectedCityId}
            onChange={(e) => setSelectedCityId(e.target.value)}
          >
            <option value="">All cities</option>
            {destinations.map((dest) => (
              <option key={dest.id} value={dest.id}>
                {dest.name}
              </option>
            ))}
          </Select>
        </div>
      ) : null}

      {filterMode === "day" ? (
        <div className="max-w-xs">
          <Select
            label="Filter by Day"
            value={selectedDayId}
            onChange={(e) => setSelectedDayId(e.target.value)}
          >
            <option value="">All days</option>
            {allDays.map((day) => (
              <option key={day.id} value={day.id}>
                Day {day.day_number}: {day.title} ({day.destinationName})
              </option>
            ))}
          </Select>
        </div>
      ) : null}

      {filterMode === "place" ? (
        <div className="max-w-xs">
          <Select
            label="Filter by Place Block"
            value={selectedPlaceId}
            onChange={(e) => setSelectedPlaceId(e.target.value)}
          >
            <option value="">All places</option>
            {placeBlocks.map((block) => (
              <option key={block.id} value={block.id}>
                {block.title}
              </option>
            ))}
          </Select>
        </div>
      ) : null}

      {!readOnly && showUploader ? (
        <Card className="p-4 space-y-3">
          <div className="max-w-sm">
            <Select
              label="Save under Place (optional)"
              value={uploadPlaceId}
              onChange={(e) => setUploadPlaceId(e.target.value)}
            >
              <option value="">Trip General Folder</option>
              {placeBlocks.map((block) => (
                <option key={block.id} value={block.id}>
                  {block.title}
                </option>
              ))}
            </Select>
          </div>
          <PlacePhotoUploader
            tripId={tripId}
            destinationId={uploadTargetBlock?.destination_id ?? null}
            placeBlockId={uploadTargetBlock?.id ?? null}
            onUploaded={() => {
              onPhotosChanged?.();
            }}
          />
        </Card>
      ) : null}

      {filteredPhotos.length === 0 ? (
        <EmptyState
          icon={<ImageIcon className="h-5 w-5" strokeWidth={1.5} />}
          title="No trip photos yet"
          description={
            readOnly
              ? "Photos uploaded by the trip organizers will appear here."
              : "Upload photos directly to your personal Google Drive or sync an existing Koto folder."
          }
          action={
            !readOnly ? (
              <Button
                size="sm"
                onClick={() => setShowUploader(true)}
                iconLeft={<Upload className="h-3.5 w-3.5" strokeWidth={1.5} />}
              >
                Upload Photos
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4">
          {filteredPhotos.map((photo) => {
            const place = photo.place_block_id
              ? placeById.get(photo.place_block_id)
              : null;
            const dest = photo.destination_id
              ? destById.get(photo.destination_id)
              : null;

            return (
              <button
                key={photo.id}
                type="button"
                onClick={() => setLightboxPhotoId(photo.id)}
                className="group relative aspect-[4/3] overflow-hidden rounded-[14px] border border-[#E8E4DA] bg-[#F7F5EF] text-left shadow-[0_1px_2px_rgba(31,30,28,0.04)] transition-all hover:border-[#C9C3B5] hover:shadow-[0_6px_18px_rgba(31,30,28,0.08)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C96442]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={buildPhotoMediaUrl(photo.id, "thumb", shareToken)}
                  alt={photo.caption ?? photo.file_name}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />

                {photo.is_cover ? (
                  <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-[#FAF9F5]/95 px-2 py-0.5 text-[11px] font-medium text-[#C96442] shadow-sm">
                    <Star className="h-3 w-3 fill-[#C96442]" strokeWidth={1.5} />
                    Cover
                  </span>
                ) : null}

                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1F1E1C]/75 via-[#1F1E1C]/30 to-transparent p-2.5 opacity-0 transition-opacity group-hover:opacity-100">
                  <p className="truncate text-xs font-medium text-[#FAF9F5]">
                    {photo.caption ?? photo.file_name}
                  </p>
                  {place || dest ? (
                    <p className="mt-0.5 truncate text-[11px] text-[#E8E4DA]">
                      {place?.title ?? dest?.name}
                    </p>
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {lightboxPhoto ? (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-[#1F1E1C]/92 backdrop-blur-sm text-[#FAF9F5]"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex items-center justify-between border-b border-[#FAF9F5]/12 px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-2">
              <span className="truncate text-sm font-medium">
                {lightboxPhoto.file_name}
              </span>
              <span className="font-mono text-xs tabular-nums text-[#C9C3B5]">
                {lightboxIndex + 1} / {filteredPhotos.length}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setLightboxPhotoId(null)}
              className="rounded-lg p-1.5 text-[#C9C3B5] transition-colors hover:bg-[#FAF9F5]/10 hover:text-[#FAF9F5]"
              aria-label="Close lightbox"
            >
              <X className="h-5 w-5" strokeWidth={1.5} />
            </button>
          </div>

          <div className="relative flex flex-1 items-center justify-center overflow-hidden p-4 sm:p-8">
            {lightboxIndex > 0 ? (
              <button
                type="button"
                onClick={() =>
                  setLightboxPhotoId(filteredPhotos[lightboxIndex - 1].id)
                }
                aria-label="Previous photo"
                className="absolute left-3 z-10 rounded-full bg-[#1F1E1C]/70 p-2 text-[#FAF9F5] transition-colors hover:bg-[#1F1E1C]"
              >
                <ChevronLeft className="h-5 w-5" strokeWidth={1.5} />
              </button>
            ) : null}

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={buildPhotoMediaUrl(lightboxPhoto.id, "full", shareToken)}
              alt={lightboxPhoto.caption ?? lightboxPhoto.file_name}
              className="max-h-full max-w-full rounded-[12px] object-contain shadow-2xl"
            />

            {lightboxIndex < filteredPhotos.length - 1 ? (
              <button
                type="button"
                onClick={() =>
                  setLightboxPhotoId(filteredPhotos[lightboxIndex + 1].id)
                }
                aria-label="Next photo"
                className="absolute right-3 z-10 rounded-full bg-[#1F1E1C]/70 p-2 text-[#FAF9F5] transition-colors hover:bg-[#1F1E1C]"
              >
                <ChevronRight className="h-5 w-5" strokeWidth={1.5} />
              </button>
            ) : null}
          </div>

          <div className="border-t border-[#FAF9F5]/12 bg-[#1F1E1C]/95 px-4 py-3.5 sm:px-6">
            <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
              <div className="flex flex-1 flex-wrap items-center gap-2 min-w-[220px]">
                {lightboxPhoto.place_block_id &&
                placeById.get(lightboxPhoto.place_block_id) ? (
                  <button
                    type="button"
                    onClick={() => {
                      const placeId = lightboxPhoto.place_block_id!;
                      const dayId = lightboxPhoto.day_id;
                      setLightboxPhotoId(null);
                      onJumpToBlock?.(placeId, dayId);
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-[#FAF9F5]/20 bg-[#FAF9F5]/10 px-2.5 py-1 text-xs text-[#FAF9F5] transition-colors hover:bg-[#FAF9F5]/20"
                  >
                    <MapPin className="h-3 w-3 text-[#C96442]" strokeWidth={1.5} />
                    {placeById.get(lightboxPhoto.place_block_id)?.title}
                    {lightboxPhoto.day_id && dayById.get(lightboxPhoto.day_id)
                      ? ` · Day ${dayById.get(lightboxPhoto.day_id)?.day_number}`
                      : ""}
                  </button>
                ) : null}

                {!readOnly ? (
                  <div className="flex flex-1 items-center gap-2">
                    <input
                      type="text"
                      value={captionDraft}
                      onChange={(e) => setCaptionDraft(e.target.value)}
                      placeholder="Add a caption…"
                      className="h-8 flex-1 min-w-[160px] rounded-[10px] border border-[#FAF9F5]/20 bg-[#FAF9F5]/10 px-3 text-xs text-[#FAF9F5] placeholder:text-[#8C887E] focus:outline-none focus:ring-2 focus:ring-[#C96442]"
                    />
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={savingMeta}
                      onClick={handleSaveCaption}
                    >
                      Save
                    </Button>
                  </div>
                ) : lightboxPhoto.caption ? (
                  <p className="text-sm text-[#E8E4DA]">{lightboxPhoto.caption}</p>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!readOnly ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={savingMeta}
                    onClick={() => handleSetCover(lightboxPhoto)}
                    iconLeft={<Star className="h-3.5 w-3.5" strokeWidth={1.5} />}
                  >
                    {lightboxPhoto.is_cover ? "Cover Photo" : "Set as Cover"}
                  </Button>
                ) : null}

                {lightboxPhoto.drive_web_view_link ? (
                  <a
                    href={lightboxPhoto.drive_web_view_link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-8 items-center gap-1.5 rounded-[10px] border border-[#FAF9F5]/20 bg-[#FAF9F5]/10 px-3 text-xs font-medium text-[#FAF9F5] transition-colors hover:bg-[#FAF9F5]/20"
                  >
                    <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Open in Drive
                  </a>
                ) : null}

                {!readOnly ? (
                  <Button
                    size="sm"
                    variant="danger"
                    loading={savingMeta}
                    onClick={() => handleDelete(lightboxPhoto)}
                    iconLeft={<Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />}
                  >
                    Delete
                  </Button>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
