"use client";

import { useCallback, useRef, useState } from "react";
import { Folder, ImagePlus, Loader2, UploadCloud } from "lucide-react";
import { Button, toast } from "@/components/ui";
import type { PlacePhotoUploaderProps, TripPhoto } from "@/types/contracts";

interface UploadItemState {
  id: string;
  fileName: string;
  previewUrl: string;
  progress: number;
  status: "uploading" | "done" | "error";
  error?: string;
}

const MAX_DIRECT_FALLBACK_BYTES = 4 * 1024 * 1024;

function putFileWithProgress(
  uploadUrl: string,
  file: File,
  onProgress: (pct: number) => void
): Promise<{
  id: string;
  name?: string;
  mimeType?: string;
  size?: string;
  webViewLink?: string;
  imageMediaMetadata?: { width?: number; height?: number; time?: string };
}> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", uploadUrl, true);
    xhr.setRequestHeader("Content-Type", file.type || "image/jpeg");

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const json = JSON.parse(xhr.responseText);
          resolve(json);
        } catch {
          reject(new Error("Invalid response from Google Drive upload"));
        }
      } else {
        reject(new Error(`Drive upload failed with status ${xhr.status}`));
      }
    };

    xhr.onerror = () => reject(new Error("Resumable upload network error"));
    xhr.send(file);
  });
}

export function PlacePhotoUploader({
  tripId,
  destinationId,
  dayId,
  placeBlockId,
  folderPathLabel: initialFolderPathLabel,
  onUploaded,
}: PlacePhotoUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [items, setItems] = useState<UploadItemState[]>([]);
  const [folderPathLabel, setFolderPathLabel] = useState<string | undefined>(
    initialFolderPathLabel
  );

  const updateItem = useCallback((id: string, patch: Partial<UploadItemState>) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  }, []);

  const uploadSingleFile = useCallback(
    async (file: File, itemId: string): Promise<TripPhoto | null> => {
      try {
        const sessionRes = await fetch("/api/photos/upload-session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tripId,
            destinationId: destinationId ?? null,
            dayId: dayId ?? null,
            placeBlockId: placeBlockId ?? null,
            fileName: file.name || "photo.jpg",
            mimeType: file.type || "image/jpeg",
            sizeBytes: file.size,
          }),
        });

        const sessionData = await sessionRes.json();
        if (!sessionRes.ok) {
          throw new Error(sessionData.error ?? "Failed to start Drive upload session");
        }

        if (sessionData.folderPathLabel) {
          setFolderPathLabel(sessionData.folderPathLabel as string);
        }

        try {
          const driveFile = await putFileWithProgress(
            sessionData.uploadUrl as string,
            file,
            (pct) => updateItem(itemId, { progress: pct })
          );

          const completeRes = await fetch("/api/photos/complete", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              tripId,
              destinationId: destinationId ?? null,
              dayId: dayId ?? null,
              placeBlockId: placeBlockId ?? null,
              driveFileId: driveFile.id,
              driveFolderId: sessionData.folderId,
              driveWebViewLink: driveFile.webViewLink ?? null,
              fileName: driveFile.name ?? file.name,
              mimeType: driveFile.mimeType ?? (file.type || "image/jpeg"),
              sizeBytes: driveFile.size ? Number(driveFile.size) : file.size,
              width: driveFile.imageMediaMetadata?.width ?? null,
              height: driveFile.imageMediaMetadata?.height ?? null,
              takenAt: driveFile.imageMediaMetadata?.time ?? null,
            }),
          });

          const completeData = await completeRes.json();
          if (!completeRes.ok) {
            throw new Error(completeData.error ?? "Failed to save photo metadata");
          }

          updateItem(itemId, { progress: 100, status: "done" });
          return completeData.photo as TripPhoto;
        } catch (resumableErr) {
          if (file.size > MAX_DIRECT_FALLBACK_BYTES) {
            throw resumableErr;
          }

          // Fallback to direct multipart upload (<= 4 MB)
          const form = new FormData();
          form.append("file", file);
          form.append("tripId", tripId);
          if (destinationId) form.append("destinationId", destinationId);
          if (dayId) form.append("dayId", dayId);
          if (placeBlockId) form.append("placeBlockId", placeBlockId);

          const directRes = await fetch("/api/photos/upload-direct", {
            method: "POST",
            body: form,
          });
          const directData = await directRes.json();
          if (!directRes.ok) {
            throw new Error(directData.error ?? "Direct upload failed");
          }
          if (directData.folderPathLabel) {
            setFolderPathLabel(directData.folderPathLabel as string);
          }

          updateItem(itemId, { progress: 100, status: "done" });
          return directData.photo as TripPhoto;
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : "Upload failed";
        updateItem(itemId, { status: "error", error: message });
        return null;
      }
    },
    [dayId, destinationId, placeBlockId, tripId, updateItem]
  );

  const handleFiles = useCallback(
    async (fileList: FileList | null) => {
      if (!fileList || fileList.length === 0) return;

      const files = Array.from(fileList).filter((f) => f.type.startsWith("image/"));
      if (files.length === 0) {
        toast({
          variant: "default",
          title: "Please select image files",
          description: "JPG, PNG, WEBP, or HEIC photos are supported.",
        });
        return;
      }

      const newItems: UploadItemState[] = files.map((file, idx) => ({
        id: `${Date.now()}_${idx}_${file.name}`,
        fileName: file.name,
        previewUrl: URL.createObjectURL(file),
        progress: 5,
        status: "uploading",
      }));

      setItems((prev) => [...newItems, ...prev]);

      const uploadedPhotos: TripPhoto[] = [];
      const concurrency = 3;
      for (let i = 0; i < files.length; i += concurrency) {
        const batch = files.slice(i, i + concurrency);
        const batchItems = newItems.slice(i, i + concurrency);
        const results = await Promise.all(
          batch.map((file, idx) => uploadSingleFile(file, batchItems[idx].id))
        );
        for (const photo of results) {
          if (photo) uploadedPhotos.push(photo);
        }
      }

      if (uploadedPhotos.length > 0) {
        toast({
          variant: "success",
          title: `Uploaded ${uploadedPhotos.length} photo${
            uploadedPhotos.length > 1 ? "s" : ""
          }`,
          description: "Saved directly to your Google Drive folder.",
        });
        onUploaded?.(uploadedPhotos);
      }
    },
    [onUploaded, uploadSingleFile]
  );

  return (
    <div className="space-y-3">
      {folderPathLabel ? (
        <div className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[#E8E4DA] bg-[#F7F5EF] px-3 py-1 text-[11px] text-[#5C5952]">
          <Folder className="h-3.5 w-3.5 shrink-0 text-[#C96442]" strokeWidth={1.5} />
          <span className="truncate font-mono">{folderPathLabel}</span>
        </div>
      ) : null}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          void handleFiles(e.dataTransfer.files);
        }}
        className={`flex flex-col items-center justify-center rounded-[14px] border border-dashed px-4 py-5 text-center transition-colors ${
          isDragging
            ? "border-[#C96442] bg-[#F9EAE4]/60"
            : "border-[#DDD8CC] bg-[#F7F5EF]/70 hover:border-[#C9C3B5]"
        }`}
      >
        <UploadCloud className="h-6 w-6 text-[#C96442]" strokeWidth={1.5} />
        <p className="mt-2 text-sm font-medium text-[#1F1E1C]">
          Drop trip photos here
        </p>
        <p className="mt-0.5 text-xs text-[#8C887E]">
          Uploaded straight to your personal Google Drive folder
        </p>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            void handleFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="mt-3"
          onClick={() => inputRef.current?.click()}
          iconLeft={<ImagePlus className="h-3.5 w-3.5" strokeWidth={1.5} />}
        >
          Choose Photos
        </Button>
      </div>

      {items.length > 0 ? (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex items-center gap-2.5 rounded-[12px] border border-[#E8E4DA] bg-[#FFFFFF] p-2"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.previewUrl}
                alt={item.fileName}
                className="h-10 w-10 shrink-0 rounded-[8px] object-cover border border-[#E8E4DA]"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-[#1F1E1C]">
                    {item.fileName}
                  </span>
                  {item.status === "uploading" ? (
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums text-[#5C5952]">
                      <Loader2 className="h-3 w-3 animate-spin" strokeWidth={1.5} />
                      {item.progress}%
                    </span>
                  ) : item.status === "done" ? (
                    <span className="text-[11px] font-medium text-[#2F663A]">
                      Saved
                    </span>
                  ) : (
                    <span className="text-[11px] font-medium text-[#A63A26]">
                      Failed
                    </span>
                  )}
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#EFECE3]">
                  <div
                    className={`h-full transition-all duration-200 ${
                      item.status === "error" ? "bg-[#A63A26]" : "bg-[#C96442]"
                    }`}
                    style={{ width: `${item.progress}%` }}
                  />
                </div>
                {item.error ? (
                  <p className="mt-1 truncate text-[11px] text-[#A63A26]">
                    {item.error}
                  </p>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
