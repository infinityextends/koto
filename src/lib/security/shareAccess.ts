import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SharedTripSnapshot } from "@/types/domain";

export interface GeneratedShareToken {
  rawToken: string;
  tokenHash: string;
}

/**
 * Generates a 24-byte CSPRNG base64url capability token and its SHA-256 hex digest.
 * Only the tokenHash is ever persisted in PostgreSQL.
 */
export function generateShareToken(): GeneratedShareToken {
  const rawToken = crypto.randomBytes(24).toString("base64url");
  const tokenHash = hashShareToken(rawToken);
  return { rawToken, tokenHash };
}

/**
 * Computes the SHA-256 hex digest matching Postgres encode(digest(token, 'sha256'), 'hex').
 */
export function hashShareToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken, "utf8").digest("hex");
}

/**
 * Validates a capability token via SECURITY DEFINER RPC and returns the shared trip snapshot.
 * Returns null if invalid, expired, or revoked.
 */
export async function getSharedTripSnapshot(
  supabase: SupabaseClient,
  rawToken: string
): Promise<SharedTripSnapshot | null> {
  const trimmed = rawToken.trim();
  if (!trimmed) return null;

  const { data, error } = await supabase.rpc("get_shared_trip_snapshot", {
    p_raw_token: trimmed,
  });

  if (error || !data) {
    return null;
  }

  return data as SharedTripSnapshot;
}

/**
 * Claims a capability link for the currently authenticated user via SECURITY DEFINER RPC.
 * Returns the trip_id if valid, or null otherwise.
 */
export async function claimShareLink(
  supabase: SupabaseClient,
  rawToken: string
): Promise<string | null> {
  const trimmed = rawToken.trim();
  if (!trimmed) return null;

  const { data, error } = await supabase.rpc("claim_share_link", {
    p_raw_token: trimmed,
  });

  if (error || !data) {
    return null;
  }

  return data as string;
}
