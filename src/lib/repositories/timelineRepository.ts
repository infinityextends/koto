import type { SupabaseClient } from "@supabase/supabase-js";
import {
  generateInitialSortKeys,
  reconcileTransitSegments,
  sortBySortKey,
} from "@/lib/domain/timelineEngine";
import type {
  TimelineItemRow,
  TransitRouteCacheRow,
  TransitSegmentRow,
} from "@/types/database";
import type { GeoJsonLineString, TransitMode } from "@/types/domain";

async function syncDayTransitSegments(
  supabase: SupabaseClient,
  dayId: string
): Promise<TransitSegmentRow[]> {
  const [itemsRes, segsRes] = await Promise.all([
    supabase
      .from("timeline_items")
      .select("id, trip_id, day_id, sort_key")
      .eq("day_id", dayId),
    supabase.from("transit_segments").select("*").eq("day_id", dayId),
  ]);

  if (itemsRes.error) throw new Error(itemsRes.error.message);
  if (segsRes.error) throw new Error(segsRes.error.message);

  const orderedItems = sortBySortKey(
    (itemsRes.data ?? []) as Array<{
      id: string;
      trip_id: string;
      day_id: string;
      sort_key: string;
    }>
  );
  const existingSegments = (segsRes.data ?? []) as TransitSegmentRow[];

  const reconciled = reconcileTransitSegments(orderedItems, existingSegments);

  if (reconciled.deletedIds.length > 0) {
    const { error: delErr } = await supabase
      .from("transit_segments")
      .delete()
      .in("id", reconciled.deletedIds);
    if (delErr) throw new Error(delErr.message);
  }

  if (reconciled.created.length > 0) {
    const { error: insErr } = await supabase
      .from("transit_segments")
      .insert(reconciled.created);
    if (insErr) throw new Error(insErr.message);
  }

  return reconciled.segments;
}

export async function createTimelineItem(
  supabase: SupabaseClient,
  input: {
    id?: string;
    trip_id: string;
    day_id: string;
    block_id: string;
    sort_key: string;
    start_time?: string | null;
    duration_min?: number;
    slot_notes?: string | null;
    is_completed?: boolean;
  }
): Promise<{ item: TimelineItemRow; transit_segments: TransitSegmentRow[] }> {
  const { data, error } = await supabase
    .from("timeline_items")
    .insert({
      ...(input.id ? { id: input.id } : {}),
      trip_id: input.trip_id,
      day_id: input.day_id,
      block_id: input.block_id,
      sort_key: input.sort_key,
      start_time: input.start_time ?? null,
      duration_min: input.duration_min ?? 60,
      slot_notes: input.slot_notes ?? null,
      is_completed: input.is_completed ?? false,
    })
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  const item = data as TimelineItemRow;
  const transit_segments = await syncDayTransitSegments(supabase, item.day_id);

  return { item, transit_segments };
}

export async function updateTimelineItem(
  supabase: SupabaseClient,
  id: string,
  patch: Partial<Omit<TimelineItemRow, "id" | "trip_id" | "block_id" | "created_at">>
): Promise<TimelineItemRow> {
  const { data: existing, error: fetchErr } = await supabase
    .from("timeline_items")
    .select("day_id")
    .eq("id", id)
    .single();
  if (fetchErr) throw new Error(fetchErr.message);

  const oldDayId = (existing as { day_id: string }).day_id;

  const { data, error } = await supabase
    .from("timeline_items")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  const updated = data as TimelineItemRow;

  if (patch.day_id && patch.day_id !== oldDayId) {
    await Promise.all([
      syncDayTransitSegments(supabase, oldDayId),
      syncDayTransitSegments(supabase, patch.day_id),
    ]);
  } else if (patch.sort_key) {
    await syncDayTransitSegments(supabase, updated.day_id);
  }

  return updated;
}

export async function deleteTimelineItem(
  supabase: SupabaseClient,
  id: string
): Promise<{ day_id: string; transit_segments: TransitSegmentRow[] }> {
  const { data: existing, error: fetchErr } = await supabase
    .from("timeline_items")
    .select("day_id")
    .eq("id", id)
    .single();
  if (fetchErr) throw new Error(fetchErr.message);

  const dayId = (existing as { day_id: string }).day_id;

  const { error } = await supabase.from("timeline_items").delete().eq("id", id);
  if (error) throw new Error(error.message);

  const transit_segments = await syncDayTransitSegments(supabase, dayId);
  return { day_id: dayId, transit_segments };
}

export async function reorderTimelineItems(
  supabase: SupabaseClient,
  params: {
    trip_id: string;
    day_id: string;
    ordered_item_ids: string[];
  }
): Promise<{
  items: TimelineItemRow[];
  transit_segments: TransitSegmentRow[];
}> {
  const keys = generateInitialSortKeys(params.ordered_item_ids.length);

  await Promise.all(
    params.ordered_item_ids.map((itemId, idx) =>
      supabase
        .from("timeline_items")
        .update({ sort_key: keys[idx], day_id: params.day_id })
        .eq("id", itemId)
        .eq("trip_id", params.trip_id)
    )
  );

  const { data: itemsData, error: itemsErr } = await supabase
    .from("timeline_items")
    .select("*")
    .eq("day_id", params.day_id);
  if (itemsErr) throw new Error(itemsErr.message);

  const items = sortBySortKey((itemsData ?? []) as TimelineItemRow[]);
  const transit_segments = await syncDayTransitSegments(supabase, params.day_id);

  return { items, transit_segments };
}

export async function upsertTransitSegment(
  supabase: SupabaseClient,
  input: {
    trip_id: string;
    day_id: string;
    from_item_id: string;
    to_item_id: string;
    mode?: TransitMode;
    duration_min?: number | null;
    distance_m?: number | null;
    line_name?: string | null;
    cost_amount?: number | null;
    cost_currency?: string | null;
    notes?: string | null;
    route_geojson?: GeoJsonLineString | null;
    is_manual_override?: boolean;
  }
): Promise<TransitSegmentRow> {
  const { data, error } = await supabase
    .from("transit_segments")
    .upsert(
      {
        trip_id: input.trip_id,
        day_id: input.day_id,
        from_item_id: input.from_item_id,
        to_item_id: input.to_item_id,
        mode: input.mode ?? "walk",
        duration_min: input.duration_min ?? null,
        distance_m: input.distance_m ?? null,
        line_name: input.line_name ?? null,
        cost_amount: input.cost_amount ?? null,
        cost_currency: input.cost_currency ?? null,
        notes: input.notes ?? null,
        route_geojson: input.route_geojson ?? null,
        is_manual_override: input.is_manual_override ?? false,
      },
      { onConflict: "from_item_id,to_item_id" }
    )
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return data as TransitSegmentRow;
}

export async function updateTransitSegment(
  supabase: SupabaseClient,
  id: string,
  patch: Partial<
    Omit<TransitSegmentRow, "id" | "trip_id" | "day_id" | "from_item_id" | "to_item_id">
  >
): Promise<TransitSegmentRow> {
  const { data, error } = await supabase
    .from("transit_segments")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return data as TransitSegmentRow;
}

export async function getCachedTransitRoute(
  supabase: SupabaseClient,
  cacheKey: string
): Promise<TransitRouteCacheRow | null> {
  const { data, error } = await supabase
    .from("transit_route_cache")
    .select("*")
    .eq("cache_key", cacheKey)
    .maybeSingle();

  if (error) return null;
  return (data as TransitRouteCacheRow | null) ?? null;
}

export async function saveCachedTransitRoute(
  supabase: SupabaseClient,
  entry: {
    cache_key: string;
    distance_m: number;
    duration_min: number;
    route_geojson: GeoJsonLineString | null;
  }
): Promise<void> {
  await supabase.from("transit_route_cache").upsert(
    {
      cache_key: entry.cache_key,
      distance_m: entry.distance_m,
      duration_min: entry.duration_min,
      route_geojson: entry.route_geojson,
      cached_at: new Date().toISOString(),
    },
    { onConflict: "cache_key" }
  );
}
