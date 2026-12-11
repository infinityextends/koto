import type { SupabaseClient } from "@supabase/supabase-js";
import type { TripMemberRow } from "@/types/database";

export async function listTripMembers(
  supabase: SupabaseClient,
  tripId: string,
  options?: { includeInactive?: boolean }
): Promise<TripMemberRow[]> {
  let query = supabase
    .from("trip_members")
    .select("*")
    .eq("trip_id", tripId)
    .order("created_at", { ascending: true });

  if (!options?.includeInactive) {
    query = query.eq("is_active", true);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []) as TripMemberRow[];
}

export async function getTripMember(
  supabase: SupabaseClient,
  tripId: string,
  memberId: string
): Promise<TripMemberRow | null> {
  const { data, error } = await supabase
    .from("trip_members")
    .select("*")
    .eq("trip_id", tripId)
    .eq("id", memberId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return (data as TripMemberRow | null) ?? null;
}

export async function createTripMember(
  supabase: SupabaseClient,
  tripId: string,
  input: {
    display_name: string;
    email?: string | null;
    payment_handle?: string | null;
    avatar_color?: string;
    avatar_emoji?: string | null;
    user_id?: string | null;
  }
): Promise<TripMemberRow> {
  const { data, error } = await supabase
    .from("trip_members")
    .insert({
      trip_id: tripId,
      display_name: input.display_name,
      email: input.email ?? null,
      payment_handle: input.payment_handle ?? null,
      avatar_color: input.avatar_color ?? "#F9EAE4",
      avatar_emoji: input.avatar_emoji ?? "✦",
      user_id: input.user_id ?? null,
      is_active: true,
    })
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return data as TripMemberRow;
}

export async function updateTripMember(
  supabase: SupabaseClient,
  tripId: string,
  memberId: string,
  patch: Partial<
    Omit<TripMemberRow, "id" | "trip_id" | "created_at">
  >
): Promise<TripMemberRow> {
  const { data, error } = await supabase
    .from("trip_members")
    .update(patch)
    .eq("trip_id", tripId)
    .eq("id", memberId)
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return data as TripMemberRow;
}

export async function deleteOrDeactivateTripMember(
  supabase: SupabaseClient,
  tripId: string,
  memberId: string
): Promise<{ mode: "deleted" | "deactivated"; member?: TripMemberRow }> {
  const [{ count: paidCount, error: paidErr }, { count: splitCount, error: splitErr }] =
    await Promise.all([
      supabase
        .from("trip_expenses")
        .select("id", { count: "exact", head: true })
        .eq("trip_id", tripId)
        .eq("paid_by_member_id", memberId),
      supabase
        .from("expense_splits")
        .select("id", { count: "exact", head: true })
        .eq("trip_id", tripId)
        .eq("member_id", memberId),
    ]);

  if (paidErr) throw new Error(paidErr.message);
  if (splitErr) throw new Error(splitErr.message);

  if ((paidCount ?? 0) > 0 || (splitCount ?? 0) > 0) {
    const member = await updateTripMember(supabase, tripId, memberId, {
      is_active: false,
    });
    return { mode: "deactivated", member };
  }

  const { error } = await supabase
    .from("trip_members")
    .delete()
    .eq("trip_id", tripId)
    .eq("id", memberId);

  if (error) throw new Error(error.message);
  return { mode: "deleted" };
}
