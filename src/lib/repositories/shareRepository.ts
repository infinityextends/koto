import type { SupabaseClient } from "@supabase/supabase-js";
import { generateShareToken } from "@/lib/security/shareAccess";
import type {
  CollaboratorSummary,
  ShareLinkSummary,
  SharePermission,
} from "@/types/domain";

export async function listShareLinks(
  supabase: SupabaseClient,
  tripId: string
): Promise<ShareLinkSummary[]> {
  const { data, error } = await supabase
    .from("share_links")
    .select("id, trip_id, permission, label, expires_at, revoked_at, created_at")
    .eq("trip_id", tripId)
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []) as ShareLinkSummary[];
}

export async function createShareLink(
  supabase: SupabaseClient,
  userId: string,
  input: {
    tripId: string;
    permission: SharePermission;
    label?: string | null;
    expiresInDays?: number | null;
  }
): Promise<{ link: ShareLinkSummary; rawToken: string }> {
  const { rawToken, tokenHash } = generateShareToken();
  const expiresAt = input.expiresInDays
    ? new Date(Date.now() + input.expiresInDays * 86_400_000).toISOString()
    : null;

  const { data, error } = await supabase
    .from("share_links")
    .insert({
      trip_id: input.tripId,
      token_hash: tokenHash,
      permission: input.permission,
      label: input.label ?? null,
      expires_at: expiresAt,
      created_by: userId,
    })
    .select("id, trip_id, permission, label, expires_at, revoked_at, created_at")
    .single();

  if (error) throw new Error(error.message);
  return { link: data as ShareLinkSummary, rawToken };
}

export async function revokeShareLink(
  supabase: SupabaseClient,
  id: string,
  tripId: string
): Promise<void> {
  const { error } = await supabase
    .from("share_links")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", id)
    .eq("trip_id", tripId);

  if (error) throw new Error(error.message);
}

export async function listCollaborators(
  supabase: SupabaseClient,
  tripId: string
): Promise<CollaboratorSummary[]> {
  const { data, error } = await supabase
    .from("trip_collaborators")
    .select("trip_id, user_id, role, added_at")
    .eq("trip_id", tripId)
    .order("added_at", { ascending: true });

  if (error) throw new Error(error.message);
  return (data ?? []) as CollaboratorSummary[];
}
