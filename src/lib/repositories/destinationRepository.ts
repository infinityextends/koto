import type { SupabaseClient } from "@supabase/supabase-js";
import {
  generateSortKeyBetween,
  sortBySortKey,
} from "@/lib/domain/timelineEngine";
import type { DestinationRow } from "@/types/database";

export async function listDestinations(
  supabase: SupabaseClient,
  tripId: string
): Promise<DestinationRow[]> {
  const { data, error } = await supabase
    .from("destinations")
    .select("*")
    .eq("trip_id", tripId);

  if (error) throw new Error(error.message);
  return sortBySortKey((data ?? []) as DestinationRow[]);
}

export async function createDestination(
  supabase: SupabaseClient,
  input: {
    trip_id: string;
    name: string;
    region?: string | null;
    notes?: string | null;
    start_date?: string | null;
    end_date?: string | null;
    center_lat?: number | null;
    center_lng?: number | null;
    arrival_transit_summary?: string | null;
    sort_key?: string;
  }
): Promise<DestinationRow> {
  let sortKey = input.sort_key;
  if (!sortKey) {
    const existing = await listDestinations(supabase, input.trip_id);
    const lastKey =
      existing.length > 0 ? existing[existing.length - 1].sort_key : null;
    sortKey = generateSortKeyBetween(lastKey, null);
  }

  const { data, error } = await supabase
    .from("destinations")
    .insert({
      trip_id: input.trip_id,
      name: input.name,
      region: input.region ?? null,
      notes: input.notes ?? null,
      start_date: input.start_date ?? null,
      end_date: input.end_date ?? null,
      center_lat: input.center_lat ?? null,
      center_lng: input.center_lng ?? null,
      arrival_transit_summary: input.arrival_transit_summary ?? null,
      sort_key: sortKey,
    })
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return data as DestinationRow;
}

export async function updateDestination(
  supabase: SupabaseClient,
  id: string,
  patch: Partial<Omit<DestinationRow, "id" | "trip_id" | "created_at">>
): Promise<DestinationRow> {
  const { data, error } = await supabase
    .from("destinations")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return data as DestinationRow;
}

export async function deleteDestination(
  supabase: SupabaseClient,
  id: string
): Promise<void> {
  const { error } = await supabase.from("destinations").delete().eq("id", id);
  if (error) throw new Error(error.message);
}
