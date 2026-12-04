import type { SupabaseClient } from "@supabase/supabase-js";
import {
  generateSortKeyBetween,
  sortBySortKey,
} from "@/lib/domain/timelineEngine";
import type { ItineraryDayRow } from "@/types/database";

export async function listDays(
  supabase: SupabaseClient,
  tripId: string
): Promise<ItineraryDayRow[]> {
  const { data, error } = await supabase
    .from("itinerary_days")
    .select("*")
    .eq("trip_id", tripId);

  if (error) throw new Error(error.message);
  return sortBySortKey((data ?? []) as ItineraryDayRow[]);
}

export async function createDay(
  supabase: SupabaseClient,
  input: {
    trip_id: string;
    destination_id: string;
    day_number: number;
    date?: string | null;
    title: string;
    summary_notes?: string | null;
    sort_key?: string;
  }
): Promise<ItineraryDayRow> {
  let sortKey = input.sort_key;
  if (!sortKey) {
    const { data: existingData, error: existingErr } = await supabase
      .from("itinerary_days")
      .select("sort_key")
      .eq("destination_id", input.destination_id);
    if (existingErr) throw new Error(existingErr.message);

    const sorted = sortBySortKey(
      (existingData ?? []) as Array<{ sort_key: string }>
    );
    const lastKey = sorted.length > 0 ? sorted[sorted.length - 1].sort_key : null;
    sortKey = generateSortKeyBetween(lastKey, null);
  }

  const { data, error } = await supabase
    .from("itinerary_days")
    .insert({
      trip_id: input.trip_id,
      destination_id: input.destination_id,
      day_number: input.day_number,
      date: input.date ?? null,
      title: input.title,
      summary_notes: input.summary_notes ?? null,
      sort_key: sortKey,
    })
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return data as ItineraryDayRow;
}

export async function updateDay(
  supabase: SupabaseClient,
  id: string,
  patch: Partial<
    Omit<ItineraryDayRow, "id" | "trip_id" | "destination_id" | "created_at">
  >
): Promise<ItineraryDayRow> {
  const { data, error } = await supabase
    .from("itinerary_days")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return data as ItineraryDayRow;
}

export async function deleteDay(
  supabase: SupabaseClient,
  id: string
): Promise<void> {
  const { error } = await supabase.from("itinerary_days").delete().eq("id", id);
  if (error) throw new Error(error.message);
}
