import { NextResponse } from "next/server";
import {
  errorResponse,
  parseJsonBody,
  requireAuthenticatedUser,
} from "@/app/api/_utils";
import { canWriteTrip } from "@/app/api/photos/_helpers";
import { createTripPhoto } from "@/lib/repositories/photoRepository";
import { CompletePhotoUploadSchema } from "@/types/contracts";

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request, CompletePhotoUploadSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const allowed = await canWriteTrip(auth.supabase, parsed.data.tripId);
    if (!allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const photo = await createTripPhoto(auth.supabase, {
      tripId: parsed.data.tripId,
      destinationId: parsed.data.destinationId ?? null,
      dayId: parsed.data.dayId ?? null,
      placeBlockId: parsed.data.placeBlockId ?? null,
      ownerUserId: auth.user.id,
      driveFileId: parsed.data.driveFileId,
      driveFolderId: parsed.data.driveFolderId,
      driveWebViewLink: parsed.data.driveWebViewLink ?? null,
      fileName: parsed.data.fileName,
      mimeType: parsed.data.mimeType,
      sizeBytes: parsed.data.sizeBytes ?? null,
      width: parsed.data.width ?? null,
      height: parsed.data.height ?? null,
      caption: parsed.data.caption ?? null,
      takenAt: parsed.data.takenAt ?? null,
      isCover: parsed.data.isCover ?? false,
    });

    return NextResponse.json({ photo }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
