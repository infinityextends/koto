import type { SupabaseClient } from "@supabase/supabase-js";
import { isDriveOAuthConfigured } from "@/lib/cloud/googleDriveClient";
import type { UserCloudConnectionRow } from "@/types/database";
import type { CloudConnectionStatus, CloudConnectionSummary } from "@/types/domain";

export function toCloudConnectionSummary(
  row: UserCloudConnectionRow | null,
  configured = isDriveOAuthConfigured()
): CloudConnectionSummary {
  if (!row) {
    return {
      connected: false,
      configured,
      provider: "google_drive",
      accountEmail: null,
      accountName: null,
      status: null,
      rootFolderId: null,
      rootFolderUrl: null,
      storageUsedBytes: null,
      storageLimitBytes: null,
      verifiedAt: null,
    };
  }

  return {
    connected: row.status !== "revoked",
    configured,
    provider: "google_drive",
    accountEmail: row.account_email,
    accountName: row.account_name,
    status: row.status,
    rootFolderId: row.root_folder_id,
    rootFolderUrl: row.root_folder_id
      ? `https://drive.google.com/drive/folders/${row.root_folder_id}`
      : null,
    storageUsedBytes: row.storage_used_bytes,
    storageLimitBytes: row.storage_limit_bytes,
    verifiedAt: row.verified_at,
  };
}

export async function getCloudConnection(
  supabase: SupabaseClient,
  userId: string
): Promise<UserCloudConnectionRow | null> {
  const { data, error } = await supabase
    .from("user_cloud_connections")
    .select("*")
    .eq("user_id", userId)
    .eq("provider", "google_drive")
    .maybeSingle();

  if (error) throw new Error(error.message);
  return (data as UserCloudConnectionRow | null) ?? null;
}

export async function getCloudConnectionSummary(
  supabase: SupabaseClient,
  userId: string
): Promise<CloudConnectionSummary> {
  const configured = isDriveOAuthConfigured();
  const row = await getCloudConnection(supabase, userId);
  return toCloudConnectionSummary(row, configured);
}

export async function upsertCloudConnection(
  supabase: SupabaseClient,
  input: {
    userId: string;
    accountEmail: string;
    accountName: string | null;
    accessTokenEncrypted: string;
    refreshTokenEncrypted: string;
    tokenExpiresAt: string;
    scopes: string[];
    rootFolderId: string | null;
    storageUsedBytes: number | null;
    storageLimitBytes: number | null;
    status?: CloudConnectionStatus;
  }
): Promise<UserCloudConnectionRow> {
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("user_cloud_connections")
    .upsert(
      {
        user_id: input.userId,
        provider: "google_drive",
        account_email: input.accountEmail,
        account_name: input.accountName,
        access_token_encrypted: input.accessTokenEncrypted,
        refresh_token_encrypted: input.refreshTokenEncrypted,
        token_expires_at: input.tokenExpiresAt,
        scopes: input.scopes,
        root_folder_id: input.rootFolderId,
        storage_used_bytes: input.storageUsedBytes,
        storage_limit_bytes: input.storageLimitBytes,
        status: input.status ?? "verified",
        verified_at: now,
      },
      { onConflict: "user_id,provider" }
    )
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return data as UserCloudConnectionRow;
}

export async function updateCloudConnectionVerification(
  supabase: SupabaseClient,
  userId: string,
  input: {
    accountEmail: string;
    accountName: string | null;
    storageUsedBytes: number | null;
    storageLimitBytes: number | null;
    rootFolderId?: string | null;
  }
): Promise<UserCloudConnectionRow> {
  const patch: Record<string, unknown> = {
    account_email: input.accountEmail,
    account_name: input.accountName,
    storage_used_bytes: input.storageUsedBytes,
    storage_limit_bytes: input.storageLimitBytes,
    status: "verified",
    verified_at: new Date().toISOString(),
  };
  if (input.rootFolderId !== undefined) {
    patch.root_folder_id = input.rootFolderId;
  }

  const { data, error } = await supabase
    .from("user_cloud_connections")
    .update(patch)
    .eq("user_id", userId)
    .eq("provider", "google_drive")
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return data as UserCloudConnectionRow;
}

export async function deleteCloudConnection(
  supabase: SupabaseClient,
  userId: string
): Promise<void> {
  const { error } = await supabase
    .from("user_cloud_connections")
    .delete()
    .eq("user_id", userId)
    .eq("provider", "google_drive");

  if (error) throw new Error(error.message);
}
