import { NextResponse } from "next/server";
import {
  errorResponse,
  parseJsonBody,
  requireAuthenticatedUser,
} from "@/app/api/_utils";
import { canWriteTrip } from "@/app/api/photos/_helpers";
import {
  getValidAccessToken,
  isDriveOAuthConfigured,
  trashDriveFile,
} from "@/lib/cloud/googleDriveClient";
import {
  deleteTripPhoto,
  getPhotoById,
  updateTripPhoto,
} from "@/lib/repositories/photoRepository";
import { UpdatePhotoSchema } from "@/types/contracts";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ photoId: string }> }
) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request, UpdatePhotoSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const { photoId } = await context.params;
    const existing = await getPhotoById(auth.supabase, photoId);
    if (!existing) {
      return NextResponse.json({ error: "Photo not found" }, { status: 404 });
    }

    const allowed = await canWriteTrip(auth.supabase, existing.trip_id);
    if (!allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const photo = await updateTripPhoto(
      auth.supabase,
      photoId,
      existing.trip_id,
      parsed.data
    );
    return NextResponse.json({ photo });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ photoId: string }> }
) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  try {
    const { photoId } = await context.params;
    const existing = await getPhotoById(auth.supabase, photoId);
    if (!existing) {
      return NextResponse.json({ error: "Photo not found" }, { status: 404 });
    }

    const allowed = await canWriteTrip(auth.supabase, existing.trip_id);
    if (!allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const trashInDrive =
      new URL(request.url).searchParams.get("trashInDrive") !== "false";

    if (
      trashInDrive &&
      isDriveOAuthConfigured() &&
      existing.owner_user_id === auth.user.id
    ) {
      try {
        const { accessToken } = await getValidAccessToken(
          auth.supabase,
          auth.user.id
        );
        await trashDriveFile(accessToken, existing.drive_file_id);
      } catch {
        // Proceed with deleting the Koto metadata row even if Drive trashing fails.
      }
    }

    await deleteTripPhoto(auth.supabase, photoId);
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return errorResponse(err);
  }
}
