"use client";

import { Camera } from "lucide-react";
import type { PlacePhotoStripProps } from "@/types/contracts";

export function buildPhotoMediaUrl(
  photoId: string,
  size: "thumb" | "full" = "thumb",
  shareToken?: string
): string {
  const params = new URLSearchParams({ size });
  if (shareToken) {
    params.set("shareToken", shareToken);
  }
  return `/api/photos/${encodeURIComponent(photoId)}/media?${params.toString()}`;
}

export function PlacePhotoStrip({
  photos,
  readOnly = false,
  shareToken,
  onOpenGallery,
  onQuickUpload,
}: PlacePhotoStripProps) {
  if (photos.length === 0 && readOnly) {
    return null;
  }

  const visible = photos.slice(0, 4);
  const overflowCount = Math.max(0, photos.length - 4);

  return (
    <div className="flex items-center gap-1.5">
      {visible.map((photo) => (
        <button
          key={photo.id}
          type="button"
          onClick={() => onOpenGallery?.(photo.id)}
          title={photo.caption ?? photo.file_name}
          className="group relative h-9 w-9 overflow-hidden rounded-[9px] border border-[#E8E4DA] bg-[#F7F5EF] transition-transform hover:scale-[1.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C96442]"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={buildPhotoMediaUrl(photo.id, "thumb", shareToken)}
            alt={photo.caption ?? photo.file_name}
            loading="lazy"
            className="h-full w-full object-cover"
          />
        </button>
      ))}

      {overflowCount > 0 ? (
        <button
          type="button"
          onClick={() => onOpenGallery?.(visible[0]?.id)}
          className="inline-flex h-9 items-center justify-center rounded-[9px] border border-[#E8E4DA] bg-[#F7F5EF] px-2 font-mono text-xs font-medium tabular-nums text-[#5C5952] transition-colors hover:bg-[#EFECE3] hover:text-[#1F1E1C]"
        >
          +{overflowCount}
        </button>
      ) : null}

      {!readOnly && onQuickUpload ? (
        <button
          type="button"
          onClick={onQuickUpload}
          title="Upload photos to Drive"
          className="inline-flex h-9 w-9 items-center justify-center rounded-[9px] border border-dashed border-[#DDD8CC] bg-[#FAF9F5] text-[#5C5952] transition-colors hover:border-[#C96442] hover:bg-[#F9EAE4] hover:text-[#C96442]"
        >
          <Camera className="h-4 w-4" strokeWidth={1.5} />
        </button>
      ) : null}
    </div>
  );
}
