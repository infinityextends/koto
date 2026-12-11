import type { SupabaseClient } from "@supabase/supabase-js";
import type { TripPhoto } from "@/types/domain";

export async function listTripPhotos(
  supabase: SupabaseClient,
  tripId: string
): Promise<TripPhoto[]> {
  const { data, error } = await supabase
    .from("trip_photos")
    .select("*")
    .eq("trip_id", tripId)
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []) as TripPhoto[];
}

export async function getPhotoById(
  supabase: SupabaseClient,
  photoId: string
): Promise<TripPhoto | null> {
  const { data, error } = await supabase
    .from("trip_photos")
    .select("*")
    .eq("id", photoId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return (data as TripPhoto | null) ?? null;
}

export async function createTripPhoto(
  supabase: SupabaseClient,
  input: {
    tripId: string;
    destinationId?: string | null;
    dayId?: string | null;
    placeBlockId?: string | null;
    ownerUserId: string;
    driveFileId: string;
    driveFolderId: string;
    driveWebViewLink?: string | null;
    fileName: string;
    mimeType: string;
    sizeBytes?: number | null;
    width?: number | null;
    height?: number | null;
    caption?: string | null;
    takenAt?: string | null;
    isCover?: boolean;
  }
): Promise<TripPhoto> {
  if (input.isCover) {
    await supabase
      .from("trip_photos")
      .update({ is_cover: false })
      .eq("trip_id", input.tripId)
      .eq("is_cover", true);
  }

  const { data, error } = await supabase
    .from("trip_photos")
    .upsert(
      {
        trip_id: input.tripId,
        destination_id: input.destinationId ?? null,
        day_id: input.dayId ?? null,
        place_block_id: input.placeBlockId ?? null,
        owner_user_id: input.ownerUserId,
        drive_file_id: input.driveFileId,
        drive_folder_id: input.driveFolderId,
        drive_web_view_link:
          input.driveWebViewLink ??
          `https://drive.google.com/file/d/${input.driveFileId}/view`,
        file_name: input.fileName,
        mime_type: input.mimeType,
        size_bytes: input.sizeBytes ?? null,
        width: input.width ?? null,
        height: input.height ?? null,
        caption: input.caption ?? null,
        taken_at: input.takenAt ?? null,
        is_cover: input.isCover ?? false,
      },
      { onConflict: "trip_id,drive_file_id" }
    )
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return data as TripPhoto;
}

export async function updateTripPhoto(
  supabase: SupabaseClient,
  photoId: string,
  tripId: string,
  patch: {
    caption?: string | null;
    is_cover?: boolean;
  }
): Promise<TripPhoto> {
  if (patch.is_cover === true) {
    await supabase
      .from("trip_photos")
      .update({ is_cover: false })
      .eq("trip_id", tripId)
      .eq("is_cover", true);
  }

  const updateFields: Record<string, unknown> = {};
  if (patch.caption !== undefined) updateFields.caption = patch.caption;
  if (patch.is_cover !== undefined) updateFields.is_cover = patch.is_cover;

  const { data, error } = await supabase
    .from("trip_photos")
    .update(updateFields)
    .eq("id", photoId)
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return data as TripPhoto;
}

export async function deleteTripPhoto(
  supabase: SupabaseClient,
  photoId: string
): Promise<void> {
  const { error } = await supabase.from("trip_photos").delete().eq("id", photoId);
  if (error) throw new Error(error.message);
}
