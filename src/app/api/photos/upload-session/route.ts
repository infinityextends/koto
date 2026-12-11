import { NextResponse } from "next/server";
import {
  errorResponse,
  parseJsonBody,
  requireAuthenticatedUser,
} from "@/app/api/_utils";
import {
  canWriteTrip,
  loadTripFolderContext,
} from "@/app/api/photos/_helpers";
import { ensureFolderChain } from "@/lib/cloud/driveFolderService";
import {
  createResumableUploadSession,
  DriveNeedsReauthError,
  getValidAccessToken,
  isDriveOAuthConfigured,
} from "@/lib/cloud/googleDriveClient";
import { UploadSessionRequestSchema } from "@/types/contracts";

export async function POST(request: Request) {
  if (!isDriveOAuthConfigured()) {
    return NextResponse.json(
      { error: "Google Drive OAuth is not configured on this server." },
      { status: 503 }
    );
  }

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request, UploadSessionRequestSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const allowed = await canWriteTrip(auth.supabase, parsed.data.tripId);
    if (!allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const ctx = await loadTripFolderContext(auth.supabase, {
      tripId: parsed.data.tripId,
      destinationId: parsed.data.destinationId,
      placeBlockId: parsed.data.placeBlockId,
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
    const origin =
      request.headers.get("origin") ??
      process.env.NEXT_PUBLIC_APP_URL ??
      new URL(request.url).origin;

    const { uploadUrl } = await createResumableUploadSession({
      accessToken,
      folderId: folderChain.targetFolderId,
      fileName: parsed.data.fileName,
      mimeType: parsed.data.mimeType,
      sizeBytes: parsed.data.sizeBytes,
      origin,
      appProperties: {
        kotoTripId: parsed.data.tripId,
        ...(parsed.data.placeBlockId
          ? { kotoPlaceBlockId: parsed.data.placeBlockId }
          : {}),
      },
    });

    return NextResponse.json({
      uploadUrl,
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
