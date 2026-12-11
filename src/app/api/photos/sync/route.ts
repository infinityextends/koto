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
import {
  ensureFolderChain,
  syncDriveFolder,
} from "@/lib/cloud/driveFolderService";
import {
  DriveNeedsReauthError,
  isDriveOAuthConfigured,
} from "@/lib/cloud/googleDriveClient";
import { SyncDriveFolderSchema } from "@/types/contracts";

export async function POST(request: Request) {
  if (!isDriveOAuthConfigured()) {
    return NextResponse.json(
      { error: "Google Drive OAuth is not configured on this server." },
      { status: 503 }
    );
  }

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request, SyncDriveFolderSchema);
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

    const result = await syncDriveFolder({
      supabase: auth.supabase,
      userId: auth.user.id,
      tripId: parsed.data.tripId,
      folderId: folderChain.targetFolderId,
      destinationId: ctx.destination?.id ?? parsed.data.destinationId ?? null,
      placeBlockId: ctx.placeBlock?.id ?? parsed.data.placeBlockId ?? null,
    });

    return NextResponse.json({
      syncedCount: result.syncedCount,
      photos: result.photos,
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
