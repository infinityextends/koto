import type { SupabaseClient } from "@supabase/supabase-js";
import { buildDemoJapanTripSeed } from "@/lib/domain/demoJapanTrip";
import { sortBySortKey } from "@/lib/domain/timelineEngine";
import type {
  DestinationRow,
  ItineraryDayRow,
  PlaceBlockRow,
  TimelineItemRow,
  TransitSegmentRow,
  TripCollaboratorRow,
  TripRow,
} from "@/types/database";
import type {
  CollaboratorRole,
  DayWithTimeline,
  DestinationWithDays,
  TimelineItemWithBlock,
  TripWithTree,
} from "@/types/domain";

export async function listTrips(supabase: SupabaseClient): Promise<TripRow[]> {
  const { data, error } = await supabase
    .from("trips")
    .select("*")
    .order("updated_at", { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []) as TripRow[];
}

export async function getTripById(
  supabase: SupabaseClient,
  tripId: string
): Promise<TripRow | null> {
  const { data, error } = await supabase
    .from("trips")
    .select("*")
    .eq("id", tripId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return (data as TripRow | null) ?? null;
}

export async function getTripTree(
  supabase: SupabaseClient,
  tripId: string,
  currentUserId?: string
): Promise<TripWithTree | null> {
  const [
    tripRes,
    destRes,
    dayRes,
    blockRes,
    itemRes,
    segRes,
    collabRes,
  ] = await Promise.all([
    supabase.from("trips").select("*").eq("id", tripId).maybeSingle(),
    supabase.from("destinations").select("*").eq("trip_id", tripId),
    supabase.from("itinerary_days").select("*").eq("trip_id", tripId),
    supabase
      .from("place_blocks")
      .select("*")
      .eq("trip_id", tripId)
      .order("created_at", { ascending: true }),
    supabase.from("timeline_items").select("*").eq("trip_id", tripId),
    supabase.from("transit_segments").select("*").eq("trip_id", tripId),
    currentUserId
      ? supabase
          .from("trip_collaborators")
          .select("role")
          .eq("trip_id", tripId)
          .eq("user_id", currentUserId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  if (tripRes.error) throw new Error(tripRes.error.message);
  if (!tripRes.data) return null;
  if (destRes.error) throw new Error(destRes.error.message);
  if (dayRes.error) throw new Error(dayRes.error.message);
  if (blockRes.error) throw new Error(blockRes.error.message);
  if (itemRes.error) throw new Error(itemRes.error.message);
  if (segRes.error) throw new Error(segRes.error.message);

  const trip = tripRes.data as TripRow;
  const destinations = sortBySortKey(
    (destRes.data ?? []) as DestinationRow[]
  );
  const days = sortBySortKey((dayRes.data ?? []) as ItineraryDayRow[]);
  const placeBlocks = (blockRes.data ?? []) as PlaceBlockRow[];
  const rawItems = sortBySortKey((itemRes.data ?? []) as TimelineItemRow[]);
  const segments = (segRes.data ?? []) as TransitSegmentRow[];

  const blockMap = new Map(placeBlocks.map((b) => [b.id, b]));
  const itemsByDay = new Map<string, TimelineItemWithBlock[]>();
  for (const item of rawItems) {
    const block = blockMap.get(item.block_id);
    if (!block) continue;
    const list = itemsByDay.get(item.day_id) ?? [];
    list.push({ ...item, block });
    itemsByDay.set(item.day_id, list);
  }

  const segmentsByDay = new Map<string, TransitSegmentRow[]>();
  for (const seg of segments) {
    const list = segmentsByDay.get(seg.day_id) ?? [];
    list.push(seg);
    segmentsByDay.set(seg.day_id, list);
  }

  const daysByDest = new Map<string, DayWithTimeline[]>();
  for (const day of days) {
    const list = daysByDest.get(day.destination_id) ?? [];
    list.push({
      ...day,
      items: itemsByDay.get(day.id) ?? [],
      transit_segments: segmentsByDay.get(day.id) ?? [],
    });
    daysByDest.set(day.destination_id, list);
  }

  const destinationsWithDays: DestinationWithDays[] = destinations.map((d) => ({
    ...d,
    days: daysByDest.get(d.id) ?? [],
  }));

  let role: "owner" | CollaboratorRole | undefined;
  if (currentUserId) {
    if (trip.owner_id === currentUserId) {
      role = "owner";
    } else if (collabRes.data) {
      role = (collabRes.data as Pick<TripCollaboratorRow, "role">).role;
    }
  }

  return {
    ...trip,
    destinations: destinationsWithDays,
    place_blocks: placeBlocks,
    role,
  };
}

export async function createTrip(
  supabase: SupabaseClient,
  ownerId: string,
  input: {
    title: string;
    subtitle?: string | null;
    country_code?: string | null;
    cover_emoji?: string;
    cover_color?: string;
    start_date?: string | null;
    end_date?: string | null;
    default_currency?: string;
  }
): Promise<TripRow> {
  const id = crypto.randomUUID();
  const { error: insertError } = await supabase.from("trips").insert({
    id,
    owner_id: ownerId,
    title: input.title,
    subtitle: input.subtitle ?? null,
    country_code: input.country_code ?? null,
    cover_emoji: input.cover_emoji ?? "✦",
    cover_color: input.cover_color ?? "#EFECE6",
    start_date: input.start_date ?? null,
    end_date: input.end_date ?? null,
    default_currency: input.default_currency ?? "USD",
  });

  if (insertError) throw new Error(insertError.message);

  const { data, error } = await supabase
    .from("trips")
    .select("*")
    .eq("id", id)
    .single();

  if (error) throw new Error(error.message);
  return data as TripRow;
}

export async function updateTrip(
  supabase: SupabaseClient,
  tripId: string,
  patch: Partial<Omit<TripRow, "id" | "owner_id" | "created_at" | "updated_at">>
): Promise<TripRow> {
  const { data, error } = await supabase
    .from("trips")
    .update(patch)
    .eq("id", tripId)
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return data as TripRow;
}

export async function deleteTrip(
  supabase: SupabaseClient,
  tripId: string
): Promise<void> {
  const { error } = await supabase.from("trips").delete().eq("id", tripId);
  if (error) throw new Error(error.message);
}

export async function seedDemoJapanTrip(
  supabase: SupabaseClient,
  ownerId: string
): Promise<TripRow> {
  const seed = buildDemoJapanTripSeed(ownerId);

  const { error: tripErr } = await supabase.from("trips").insert(seed.trip);
  if (tripErr) throw new Error(tripErr.message);

  const { error: destErr } = await supabase
    .from("destinations")
    .insert(seed.destinations);
  if (destErr) throw new Error(destErr.message);

  const { error: dayErr } = await supabase
    .from("itinerary_days")
    .insert(seed.days);
  if (dayErr) throw new Error(dayErr.message);

  const { error: blockErr } = await supabase
    .from("place_blocks")
    .insert(seed.place_blocks);
  if (blockErr) throw new Error(blockErr.message);

  const { error: itemErr } = await supabase
    .from("timeline_items")
    .insert(seed.timeline_items);
  if (itemErr) throw new Error(itemErr.message);

  const { error: segErr } = await supabase
    .from("transit_segments")
    .insert(seed.transit_segments);
  if (segErr) throw new Error(segErr.message);

  // Seed v2 members & sample expenses (resilient if 0003 migration isn't applied yet)
  try {
    const { error: memErr } = await supabase
      .from("trip_members")
      .insert(seed.members);
    if (!memErr) {
      const { error: expErr } = await supabase
        .from("trip_expenses")
        .insert(seed.expenses);
      if (!expErr) {
        await supabase.from("expense_splits").insert(seed.expense_splits);
      }
    }
  } catch {
    // 0003 migration not applied yet — continue with v1 trip seed
  }

  return seed.trip;
}
