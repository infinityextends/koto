import { NextResponse } from "next/server";
import { errorResponse, requireAuthenticatedUser } from "@/app/api/_utils";
import { createServiceRoleClientIfAvailable } from "@/app/api/photos/_helpers";
import {
  DriveNeedsReauthError,
  getValidAccessToken,
  isDriveOAuthConfigured,
  streamDriveFile,
} from "@/lib/cloud/googleDriveClient";
import { getPhotoById } from "@/lib/repositories/photoRepository";
import { createClient } from "@/lib/supabase/server";
import type { SharedTripSnapshot, TripPhoto } from "@/types/domain";

export async function GET(
  request: Request,
  context: { params: Promise<{ photoId: string }> }
) {
  if (!isDriveOAuthConfigured()) {
    return NextResponse.json(
      { error: "Google Drive OAuth is not configured on this server." },
      { status: 503 }
    );
  }

  try {
    const { photoId } = await context.params;
    const url = new URL(request.url);
    const sizeParam = url.searchParams.get("size");
    const size: "thumb" | "full" = sizeParam === "thumb" ? "thumb" : "full";
    const shareToken = url.searchParams.get("shareToken");

    let photo: TripPhoto | null = null;
    let tokenClient = null;

    if (shareToken) {
      const supabase = await createClient();
      const { data, error } = await supabase.rpc("get_shared_trip_snapshot", {
        p_raw_token: shareToken,
      });
      if (error || !data) {
        return NextResponse.json({ error: "Invalid share token" }, { status: 403 });
      }
      const snapshot = data as SharedTripSnapshot;
      const found = snapshot.photos?.find((p) => p.id === photoId) ?? null;
      if (!found) {
        return NextResponse.json({ error: "Photo not found" }, { status: 404 });
      }
      photo = found;
      tokenClient = createServiceRoleClientIfAvailable();
      if (!tokenClient) {
        return NextResponse.json(
          { error: "Shared photo streaming requires SUPABASE_SERVICE_ROLE_KEY." },
          { status: 503 }
        );
      }
    } else {
      const auth = await requireAuthenticatedUser();
      if (!auth.ok) return auth.response;

      photo = await getPhotoById(auth.supabase, photoId);
      if (!photo) {
        return NextResponse.json({ error: "Photo not found" }, { status: 404 });
      }
      // Owner can read their own connection directly; collaborators use service role if configured.
      tokenClient =
        photo.owner_user_id === auth.user.id
          ? auth.supabase
          : createServiceRoleClientIfAvailable() ?? auth.supabase;
    }

    const { accessToken } = await getValidAccessToken(
      tokenClient,
      photo.owner_user_id
    );

    const driveResponse = await streamDriveFile({
      accessToken,
      fileId: photo.drive_file_id,
      size,
    });

    const contentType =
      driveResponse.headers.get("content-type") ?? photo.mime_type ?? "image/jpeg";

    return new NextResponse(driveResponse.body, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "private, max-age=3600",
      },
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
