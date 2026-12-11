import { NextResponse } from "next/server";
import { errorResponse, requireAuthenticatedUser } from "@/app/api/_utils";
import {
  canWriteTrip,
  loadTripFolderContext,
} from "@/app/api/photos/_helpers";
import { ensureFolderChain } from "@/lib/cloud/driveFolderService";
import {
  DriveNeedsReauthError,
  getValidAccessToken,
  isDriveOAuthConfigured,
  uploadFileDirect,
} from "@/lib/cloud/googleDriveClient";
import { createTripPhoto } from "@/lib/repositories/photoRepository";

const MAX_DIRECT_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB fallback limit

export async function POST(request: Request) {
  if (!isDriveOAuthConfigured()) {
    return NextResponse.json(
      { error: "Google Drive OAuth is not configured on this server." },
      { status: 503 }
    );
  }

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const tripId = String(formData.get("tripId") ?? "").trim();
    const destinationId = formData.get("destinationId")
      ? String(formData.get("destinationId")).trim()
      : null;
    const dayId = formData.get("dayId") ? String(formData.get("dayId")).trim() : null;
    const placeBlockId = formData.get("placeBlockId")
      ? String(formData.get("placeBlockId")).trim()
      : null;
    const caption = formData.get("caption")
      ? String(formData.get("caption")).slice(0, 1000)
      : null;

    if (!tripId || !(file instanceof File)) {
      return NextResponse.json(
        { error: "tripId and file are required" },
        { status: 400 }
      );
    }

    if (file.size > MAX_DIRECT_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "Direct upload fallback is limited to files <= 4 MB." },
        { status: 413 }
      );
    }

    const allowed = await canWriteTrip(auth.supabase, tripId);
    if (!allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const ctx = await loadTripFolderContext(auth.supabase, {
      tripId,
      destinationId,
      placeBlockId,
    });
    if (!ctx) {
      return NextResponse.json({ error: "Trip not found" }, { status: 404 });
    }

    const folderChain = await ensureFolderChain({
      supabase: auth.supabase,
      userId: auth.user.id,
      trip: ctx.trip,
      destination: ctx.destination,
      placeBlock: ctx.placeBlock,
    });

    const { accessToken } = await getValidAccessToken(auth.supabase, auth.user.id);
    const arrayBuffer = await file.arrayBuffer();
    const mimeType = file.type || "image/jpeg";

    const uploaded = await uploadFileDirect({
      accessToken,
      folderId: folderChain.targetFolderId,
      fileName: file.name || "photo.jpg",
      mimeType,
      bytes: new Uint8Array(arrayBuffer),
      appProperties: {
        kotoTripId: tripId,
        ...(placeBlockId ? { kotoPlaceBlockId: placeBlockId } : {}),
      },
    });

    const photo = await createTripPhoto(auth.supabase, {
      tripId,
      destinationId: ctx.destination?.id ?? destinationId,
      dayId,
      placeBlockId: ctx.placeBlock?.id ?? placeBlockId,
      ownerUserId: auth.user.id,
      driveFileId: uploaded.id,
      driveFolderId: folderChain.targetFolderId,
      driveWebViewLink: uploaded.webViewLink ?? null,
      fileName: uploaded.name || file.name || "photo.jpg",
      mimeType: uploaded.mimeType || mimeType,
      sizeBytes: uploaded.size ? Number(uploaded.size) : file.size,
      width: uploaded.imageMediaMetadata?.width ?? null,
      height: uploaded.imageMediaMetadata?.height ?? null,
      caption,
      takenAt: uploaded.imageMediaMetadata?.time ?? null,
    });

    return NextResponse.json({
      photo,
      folderId: folderChain.targetFolderId,
      folderWebUrl: folderChain.targetFolderWebUrl,
      folderPathLabel: folderChain.folderPathLabel,
    });
  } catch (err) {
    if (err instanceof DriveNeedsReauthError) {
      return NextResponse.json(
        { error: err.message, needsReauth: true },
        { status: 401 }
      );
    }
    return errorResponse(err);
  }
}
