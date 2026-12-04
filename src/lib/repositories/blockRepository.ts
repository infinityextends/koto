import type { SupabaseClient } from "@supabase/supabase-js";
import type { PlaceBlockRow } from "@/types/database";
import type { BookingStatus, PlaceCategory, SourceLink } from "@/types/domain";

export async function listBlocks(
  supabase: SupabaseClient,
  tripId: string
): Promise<PlaceBlockRow[]> {
  const { data, error } = await supabase
    .from("place_blocks")
    .select("*")
    .eq("trip_id", tripId)
    .order("created_at", { ascending: true });

  if (error) throw new Error(error.message);
  return (data ?? []) as PlaceBlockRow[];
}

export async function createBlock(
  supabase: SupabaseClient,
  userId: string,
  input: {
    trip_id: string;
    destination_id?: string | null;
    title: string;
    category?: PlaceCategory;
    address?: string | null;
    lat?: number | null;
    lng?: number | null;
    google_maps_url?: string | null;
    cover_image_url?: string | null;
    estimated_duration_min?: number;
    cost_amount?: number | null;
    cost_currency?: string;
    opening_hours?: string | null;
    booking_status?: BookingStatus;
    booking_url?: string | null;
    booking_ref?: string | null;
    source_links?: SourceLink[];
    tags?: string[];
    notes?: string | null;
  }
): Promise<PlaceBlockRow> {
  const { data, error } = await supabase
    .from("place_blocks")
    .insert({
      trip_id: input.trip_id,
      destination_id: input.destination_id ?? null,
      title: input.title,
      category: input.category ?? "other",
      address: input.address ?? null,
      lat: input.lat ?? null,
      lng: input.lng ?? null,
      google_maps_url: input.google_maps_url ?? null,
      cover_image_url: input.cover_image_url ?? null,
      estimated_duration_min: input.estimated_duration_min ?? 60,
      cost_amount: input.cost_amount ?? null,
      cost_currency: input.cost_currency ?? "USD",
      opening_hours: input.opening_hours ?? null,
      booking_status: input.booking_status ?? "none",
      booking_url: input.booking_url ?? null,
      booking_ref: input.booking_ref ?? null,
      source_links: input.source_links ?? [],
      tags: input.tags ?? [],
      notes: input.notes ?? null,
      created_by: userId,
    })
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return data as PlaceBlockRow;
}

export async function updateBlock(
  supabase: SupabaseClient,
  id: string,
  patch: Partial<
    Omit<PlaceBlockRow, "id" | "trip_id" | "created_by" | "created_at" | "updated_at">
  >
): Promise<PlaceBlockRow> {
  const { data, error } = await supabase
    .from("place_blocks")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return data as PlaceBlockRow;
}

export async function deleteBlock(
  supabase: SupabaseClient,
  id: string
): Promise<void> {
  const { error } = await supabase.from("place_blocks").delete().eq("id", id);
  if (error) throw new Error(error.message);
}
