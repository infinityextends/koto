import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";
import type { DestinationRow, PlaceBlockRow, TripRow } from "@/types/database";

export async function canWriteTrip(
  supabase: SupabaseClient,
  tripId: string
): Promise<boolean> {
  const { data, error } = await supabase.rpc("can_write_trip", {
    p_trip_id: tripId,
  });
  if (error) return false;
  return Boolean(data);
}

export async function loadTripFolderContext(
  supabase: SupabaseClient,
  input: {
    tripId: string;
    destinationId?: string | null;
    placeBlockId?: string | null;
  }
): Promise<{
  trip: Pick<TripRow, "id" | "title" | "drive_folder_id">;
  destination: Pick<DestinationRow, "id" | "name" | "drive_folder_id"> | null;
  placeBlock: Pick<PlaceBlockRow, "id" | "title" | "drive_folder_id"> | null;
} | null> {
  const { data: trip, error: tripErr } = await supabase
    .from("trips")
    .select("id, title, drive_folder_id")
    .eq("id", input.tripId)
    .maybeSingle();

  if (tripErr || !trip) return null;

  let destination: Pick<DestinationRow, "id" | "name" | "drive_folder_id"> | null = null;
  let placeBlock: Pick<PlaceBlockRow, "id" | "title" | "drive_folder_id"> | null = null;

  if (input.placeBlockId) {
    const { data: pb } = await supabase
      .from("place_blocks")
      .select("id, title, destination_id, drive_folder_id")
      .eq("id", input.placeBlockId)
      .eq("trip_id", input.tripId)
      .maybeSingle();

    if (pb) {
      placeBlock = pb as Pick<PlaceBlockRow, "id" | "title" | "drive_folder_id">;
      const effectiveDestId = input.destinationId ?? (pb.destination_id as string | null);
      if (effectiveDestId) {
        const { data: dest } = await supabase
          .from("destinations")
          .select("id, name, drive_folder_id")
          .eq("id", effectiveDestId)
          .eq("trip_id", input.tripId)
          .maybeSingle();
        if (dest) {
          destination = dest as Pick<DestinationRow, "id" | "name" | "drive_folder_id">;
        }
      }
    }
  } else if (input.destinationId) {
    const { data: dest } = await supabase
      .from("destinations")
      .select("id, name, drive_folder_id")
      .eq("id", input.destinationId)
      .eq("trip_id", input.tripId)
      .maybeSingle();
    if (dest) {
      destination = dest as Pick<DestinationRow, "id" | "name" | "drive_folder_id">;
    }
  }

  return {
    trip: trip as Pick<TripRow, "id" | "title" | "drive_folder_id">,
    destination,
    placeBlock,
  };
}

/**
 * Returns a service-role Supabase client when `SUPABASE_SERVICE_ROLE_KEY` is configured
 * so shared-link viewers and collaborators can stream photo bytes via the photo owner's
 * encrypted Google Drive token without exposing `user_cloud_connections` to clients.
 */
export function createServiceRoleClientIfAvailable(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createSupabaseClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
