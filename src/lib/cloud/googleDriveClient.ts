import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { decryptSecret, encryptSecret } from "@/lib/security/tokenCrypto";
import type { UserCloudConnectionRow } from "@/types/database";

if (typeof window !== "undefined") {
  throw new Error("googleDriveClient must only be imported on the server.");
}

const GOOGLE_OAUTH_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_OAUTH_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_OAUTH_REVOKE_URL = "https://oauth2.googleapis.com/revoke";
const GOOGLE_DRIVE_API_BASE = "https://www.googleapis.com/drive/v3";
const GOOGLE_DRIVE_UPLOAD_BASE = "https://www.googleapis.com/upload/drive/v3";

export const GOOGLE_DRIVE_SCOPES = [
  "https://www.googleapis.com/auth/drive.file",
  "https://www.googleapis.com/auth/userinfo.email",
] as const;

const TOKEN_REFRESH_BUFFER_MS = 2 * 60 * 1000;
const HEX_KEY_REGEX = /^[0-9a-fA-F]{64}$/;

export class DriveNotConfiguredError extends Error {
  constructor(message = "Google Drive OAuth is not configured on this server.") {
    super(message);
    this.name = "DriveNotConfiguredError";
  }
}

export class DriveNeedsReauthError extends Error {
  constructor(message = "Google Drive authorization expired. Please reconnect your account.") {
    super(message);
    this.name = "DriveNeedsReauthError";
  }
}

export class DriveApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "DriveApiError";
    this.status = status;
    this.code = code;
  }
}

export function isDriveOAuthConfigured(): boolean {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const encKey = process.env.CLOUD_TOKEN_ENCRYPTION_KEY?.trim() ?? "";
  return Boolean(clientId && clientSecret && HEX_KEY_REGEX.test(encKey));
}

function getOAuthCredentials(): { clientId: string; clientSecret: string } {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret || !isDriveOAuthConfigured()) {
    throw new DriveNotConfiguredError();
  }
  return { clientId, clientSecret };
}

function getStateSigningSecret(): Buffer {
  const raw = process.env.CLOUD_TOKEN_ENCRYPTION_KEY?.trim();
  if (!raw || !HEX_KEY_REGEX.test(raw)) {
    throw new DriveNotConfiguredError("CLOUD_TOKEN_ENCRYPTION_KEY is not configured.");
  }
  return Buffer.from(raw, "hex");
}

export interface SignedOAuthStatePayload {
  userId: string;
  returnTo: string;
  nonce: string;
  exp: number;
}

export function sanitizeReturnTo(returnTo: string | null | undefined): string {
  if (!returnTo || !returnTo.startsWith("/") || returnTo.startsWith("//")) {
    return "/dashboard";
  }
  return returnTo;
}

export function createSignedOAuthState(input: {
  userId: string;
  returnTo?: string | null;
  ttlSeconds?: number;
}): string {
  const secret = getStateSigningSecret();
  const payload: SignedOAuthStatePayload = {
    userId: input.userId,
    returnTo: sanitizeReturnTo(input.returnTo),
    nonce: randomBytes(16).toString("base64url"),
    exp: Math.floor(Date.now() / 1000) + (input.ttlSeconds ?? 600),
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = createHmac("sha256", secret).update(encodedPayload).digest("base64url");
  return `${encodedPayload}.${sig}`;
}

export function verifySignedOAuthState(
  stateParam: string | null,
  cookieState: string | null,
  expectedUserId: string
): SignedOAuthStatePayload | null {
  if (!stateParam || !cookieState) return null;

  const stateBuf = Buffer.from(stateParam, "utf8");
  const cookieBuf = Buffer.from(cookieState, "utf8");
  if (stateBuf.length !== cookieBuf.length || !timingSafeEqual(stateBuf, cookieBuf)) {
    return null;
  }

  const parts = stateParam.split(".");
  if (parts.length !== 2) return null;
  const [encodedPayload, sig] = parts;

  let secret: Buffer;
  try {
    secret = getStateSigningSecret();
  } catch {
    return null;
  }

  const expectedSig = createHmac("sha256", secret).update(encodedPayload).digest("base64url");
  const sigBuf = Buffer.from(sig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf8")
    ) as SignedOAuthStatePayload;
    if (
      !parsed ||
      typeof parsed.userId !== "string" ||
      parsed.userId !== expectedUserId ||
      typeof parsed.exp !== "number" ||
      parsed.exp < Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return {
      userId: parsed.userId,
      returnTo: sanitizeReturnTo(parsed.returnTo),
      nonce: parsed.nonce,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

export function buildGoogleOAuthUrl(input: {
  redirectUri: string;
  state: string;
}): string {
  const { clientId } = getOAuthCredentials();
  const url = new URL(GOOGLE_OAUTH_AUTH_URL);
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", input.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", GOOGLE_DRIVE_SCOPES.join(" "));
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("state", input.state);
  return url.toString();
}

export interface OAuthTokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  scope?: string;
  token_type: string;
}

export async function exchangeCodeForTokens(input: {
  code: string;
  redirectUri: string;
}): Promise<OAuthTokenResponse> {
  const { clientId, clientSecret } = getOAuthCredentials();
  const body = new URLSearchParams({
    code: input.code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: input.redirectUri,
    grant_type: "authorization_code",
  });

  const res = await fetch(GOOGLE_OAUTH_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  const data = (await res.json()) as OAuthTokenResponse & {
    error?: string;
    error_description?: string;
  };

  if (!res.ok || !data.access_token) {
    throw new DriveApiError(
      data.error_description ?? data.error ?? "Failed to exchange Google OAuth code",
      res.status,
      data.error
    );
  }

  return data;
}

export async function refreshAccessToken(refreshToken: string): Promise<OAuthTokenResponse> {
  const { clientId, clientSecret } = getOAuthCredentials();
  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
    grant_type: "refresh_token",
  });

  const res = await fetch(GOOGLE_OAUTH_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  const data = (await res.json()) as OAuthTokenResponse & {
    error?: string;
    error_description?: string;
  };

  if (!res.ok || !data.access_token) {
    if (data.error === "invalid_grant") {
      throw new DriveNeedsReauthError(
        data.error_description ?? "Google Drive refresh token was revoked or expired."
      );
    }
    throw new DriveApiError(
      data.error_description ?? data.error ?? "Failed to refresh Google Drive token",
      res.status,
      data.error
    );
  }

  return data;
}

/**
 * Returns a valid Google Drive access token for `userId`, refreshing automatically
 * if the stored token expires within 2 minutes. Marks `needs_reauth` on `invalid_grant`.
 */
export async function getValidAccessToken(
  supabase: SupabaseClient,
  userId: string
): Promise<{ accessToken: string; connection: UserCloudConnectionRow }> {
  const { data: connection, error } = await supabase
    .from("user_cloud_connections")
    .select("*")
    .eq("user_id", userId)
    .eq("provider", "google_drive")
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }
  if (!connection) {
    throw new DriveNeedsReauthError("Google Drive is not connected for this user.");
  }

  const row = connection as UserCloudConnectionRow;
  if (row.status === "revoked") {
    throw new DriveNeedsReauthError("Google Drive connection was revoked.");
  }

  const expiresAtMs = new Date(row.token_expires_at).getTime();
  const needsRefresh =
    !Number.isFinite(expiresAtMs) || Date.now() + TOKEN_REFRESH_BUFFER_MS >= expiresAtMs;

  if (!needsRefresh) {
    return {
      accessToken: decryptSecret(row.access_token_encrypted),
      connection: row,
    };
  }

  const plainRefreshToken = decryptSecret(row.refresh_token_encrypted);
  try {
    const refreshed = await refreshAccessToken(plainRefreshToken);
    const nextExpiresAt = new Date(Date.now() + refreshed.expires_in * 1000).toISOString();
    const nextAccessEncrypted = encryptSecret(refreshed.access_token);
    const nextRefreshEncrypted = refreshed.refresh_token
      ? encryptSecret(refreshed.refresh_token)
      : row.refresh_token_encrypted;

    const { data: updated, error: updateError } = await supabase
      .from("user_cloud_connections")
      .update({
        access_token_encrypted: nextAccessEncrypted,
        refresh_token_encrypted: nextRefreshEncrypted,
        token_expires_at: nextExpiresAt,
        status: "verified",
      })
      .eq("id", row.id)
      .select("*")
      .single();

    if (updateError) {
      throw new Error(updateError.message);
    }

    return {
      accessToken: refreshed.access_token,
      connection: updated as UserCloudConnectionRow,
    };
  } catch (err) {
    if (err instanceof DriveNeedsReauthError) {
      await supabase
        .from("user_cloud_connections")
        .update({ status: "needs_reauth" })
        .eq("id", row.id);
    }
    throw err;
  }
}

export interface DriveVerificationInfo {
  emailAddress: string;
  displayName: string | null;
  storageUsedBytes: number | null;
  storageLimitBytes: number | null;
}

export async function verifyDriveConnection(
  accessToken: string
): Promise<DriveVerificationInfo> {
  const url = `${GOOGLE_DRIVE_API_BASE}/about?fields=user(emailAddress,displayName),storageQuota(limit,usage)`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => "");
    throw new DriveApiError(
      `Google Drive verification failed (${res.status}): ${errBody}`,
      res.status
    );
  }

  const data = (await res.json()) as {
    user?: { emailAddress?: string; displayName?: string };
    storageQuota?: { limit?: string; usage?: string };
  };

  if (!data.user?.emailAddress) {
    throw new DriveApiError("Google Drive response missing user emailAddress", 502);
  }

  const used = data.storageQuota?.usage ? Number(data.storageQuota.usage) : null;
  const limit = data.storageQuota?.limit ? Number(data.storageQuota.limit) : null;

  return {
    emailAddress: data.user.emailAddress,
    displayName: data.user.displayName ?? null,
    storageUsedBytes: used !== null && Number.isFinite(used) ? used : null,
    storageLimitBytes: limit !== null && Number.isFinite(limit) ? limit : null,
  };
}

export async function revokeGoogleToken(token: string): Promise<void> {
  const res = await fetch(`${GOOGLE_OAUTH_REVOKE_URL}?token=${encodeURIComponent(token)}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
  });
  // Google returns 200 on success, 400 if already revoked — both are safe to ignore.
  if (!res.ok && res.status !== 400) {
    throw new DriveApiError(`Failed to revoke Google token (${res.status})`, res.status);
  }
}

export interface DriveFileMetadata {
  id: string;
  name: string;
  mimeType: string;
  trashed?: boolean;
  size?: string;
  webViewLink?: string;
  thumbnailLink?: string;
  createdTime?: string;
  imageMediaMetadata?: {
    width?: number;
    height?: number;
    time?: string;
  };
  appProperties?: Record<string, string>;
}

export async function getDriveFileMetadata(
  accessToken: string,
  fileId: string,
  fields = "id,name,mimeType,trashed,size,webViewLink,thumbnailLink,imageMediaMetadata,appProperties"
): Promise<DriveFileMetadata | null> {
  const url = `${GOOGLE_DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?fields=${encodeURIComponent(fields)}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (res.status === 404) return null;
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new DriveApiError(`Drive metadata fetch failed (${res.status}): ${errText}`, res.status);
  }

  return (await res.json()) as DriveFileMetadata;
}

export async function findDriveFolder(input: {
  accessToken: string;
  name: string;
  parentId?: string | null;
  kotoType?: string;
  kotoId?: string;
}): Promise<DriveFileMetadata | null> {
  const clauses: string[] = [
    "mimeType = 'application/vnd.google-apps.folder'",
    "trashed = false",
  ];
  if (input.parentId) {
    clauses.push(`'${input.parentId.replace(/'/g, "\\'")}' in parents`);
  } else {
    clauses.push("'root' in parents");
  }
  if (input.kotoType && input.kotoId) {
    clauses.push(
      `appProperties has { key='kotoType' and value='${input.kotoType.replace(/'/g, "\\'")}' }`
    );
    clauses.push(
      `appProperties has { key='kotoId' and value='${input.kotoId.replace(/'/g, "\\'")}' }`
    );
  } else {
    clauses.push(`name = '${input.name.replace(/'/g, "\\'")}'`);
  }

  const url = new URL(`${GOOGLE_DRIVE_API_BASE}/files`);
  url.searchParams.set("q", clauses.join(" and "));
  url.searchParams.set("fields", "files(id,name,mimeType,trashed,webViewLink,appProperties)");
  url.searchParams.set("pageSize", "1");

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${input.accessToken}` },
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new DriveApiError(`Drive folder search failed (${res.status}): ${errText}`, res.status);
  }

  const data = (await res.json()) as { files?: DriveFileMetadata[] };
  return data.files?.[0] ?? null;
}

export async function createDriveFolder(input: {
  accessToken: string;
  name: string;
  parentId?: string | null;
  appProperties?: Record<string, string>;
}): Promise<DriveFileMetadata> {
  const body: Record<string, unknown> = {
    name: input.name,
    mimeType: "application/vnd.google-apps.folder",
  };
  if (input.parentId) {
    body.parents = [input.parentId];
  }
  if (input.appProperties) {
    body.appProperties = input.appProperties;
  }

  const res = await fetch(
    `${GOOGLE_DRIVE_API_BASE}/files?fields=id,name,mimeType,trashed,webViewLink,appProperties`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${input.accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
      },
      body: JSON.stringify(body),
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new DriveApiError(`Drive folder creation failed (${res.status}): ${errText}`, res.status);
  }

  return (await res.json()) as DriveFileMetadata;
}

export async function createResumableUploadSession(input: {
  accessToken: string;
  folderId: string;
  fileName: string;
  mimeType: string;
  sizeBytes?: number;
  origin?: string;
  appProperties?: Record<string, string>;
}): Promise<{ uploadUrl: string }> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${input.accessToken}`,
    "Content-Type": "application/json; charset=UTF-8",
    "X-Upload-Content-Type": input.mimeType,
  };
  if (typeof input.sizeBytes === "number" && input.sizeBytes > 0) {
    headers["X-Upload-Content-Length"] = String(input.sizeBytes);
  }
  if (input.origin) {
    headers.Origin = input.origin;
  }

  const res = await fetch(
    `${GOOGLE_DRIVE_UPLOAD_BASE}/files?uploadType=resumable&fields=id,name,mimeType,size,webViewLink,imageMediaMetadata`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({
        name: input.fileName,
        parents: [input.folderId],
        mimeType: input.mimeType,
        appProperties: input.appProperties,
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new DriveApiError(
      `Failed to initiate resumable upload (${res.status}): ${errText}`,
      res.status
    );
  }

  const uploadUrl = res.headers.get("Location") ?? res.headers.get("location");
  if (!uploadUrl) {
    throw new DriveApiError("Google Drive did not return a resumable upload Location header", 502);
  }

  return { uploadUrl };
}

export async function uploadFileDirect(input: {
  accessToken: string;
  folderId: string;
  fileName: string;
  mimeType: string;
  bytes: Uint8Array;
  appProperties?: Record<string, string>;
}): Promise<DriveFileMetadata> {
  const boundary = `koto_boundary_${randomBytes(12).toString("hex")}`;
  const metadataPart = JSON.stringify({
    name: input.fileName,
    parents: [input.folderId],
    mimeType: input.mimeType,
    appProperties: input.appProperties,
  });

  const preamble = Buffer.from(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadataPart}\r\n--${boundary}\r\nContent-Type: ${input.mimeType}\r\n\r\n`,
    "utf8"
  );
  const epilogue = Buffer.from(`\r\n--${boundary}--`, "utf8");
  const body = Buffer.concat([preamble, Buffer.from(input.bytes), epilogue]);

  const res = await fetch(
    `${GOOGLE_DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name,mimeType,size,webViewLink,imageMediaMetadata`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${input.accessToken}`,
        "Content-Type": `multipart/related; boundary=${boundary}`,
        "Content-Length": String(body.length),
      },
      body,
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new DriveApiError(`Direct Drive upload failed (${res.status}): ${errText}`, res.status);
  }

  return (await res.json()) as DriveFileMetadata;
}

export async function listDriveImagesInFolder(input: {
  accessToken: string;
  folderId: string;
  pageToken?: string;
}): Promise<{ files: DriveFileMetadata[]; nextPageToken?: string }> {
  const url = new URL(`${GOOGLE_DRIVE_API_BASE}/files`);
  url.searchParams.set(
    "q",
    `'${input.folderId.replace(/'/g, "\\'")}' in parents and mimeType contains 'image/' and trashed = false`
  );
  url.searchParams.set(
    "fields",
    "nextPageToken,files(id,name,mimeType,size,webViewLink,createdTime,imageMediaMetadata,appProperties)"
  );
  url.searchParams.set("pageSize", "100");
  if (input.pageToken) {
    url.searchParams.set("pageToken", input.pageToken);
  }

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${input.accessToken}` },
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new DriveApiError(`Drive image listing failed (${res.status}): ${errText}`, res.status);
  }

  const data = (await res.json()) as {
    files?: DriveFileMetadata[];
    nextPageToken?: string;
  };
  return {
    files: data.files ?? [],
    nextPageToken: data.nextPageToken,
  };
}

export async function trashDriveFile(accessToken: string, fileId: string): Promise<void> {
  const res = await fetch(
    `${GOOGLE_DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}`,
    {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
      },
      body: JSON.stringify({ trashed: true }),
    }
  );
  if (!res.ok && res.status !== 404) {
    const errText = await res.text().catch(() => "");
    throw new DriveApiError(`Failed to trash Drive file (${res.status}): ${errText}`, res.status);
  }
}

export async function streamDriveFile(input: {
  accessToken: string;
  fileId: string;
  size: "thumb" | "full";
}): Promise<Response> {
  if (input.size === "thumb") {
    const meta = await getDriveFileMetadata(
      input.accessToken,
      input.fileId,
      "id,thumbnailLink,mimeType"
    );
    if (meta?.thumbnailLink) {
      const scaledUrl = /=s\d+/.test(meta.thumbnailLink)
        ? meta.thumbnailLink.replace(/=s\d+/, "=s800")
        : `${meta.thumbnailLink}=s800`;
      const thumbRes = await fetch(scaledUrl, {
        headers: { Authorization: `Bearer ${input.accessToken}` },
      });
      if (thumbRes.ok && thumbRes.body) {
        return thumbRes;
      }
    }
  }

  const fullRes = await fetch(
    `${GOOGLE_DRIVE_API_BASE}/files/${encodeURIComponent(input.fileId)}?alt=media`,
    {
      headers: { Authorization: `Bearer ${input.accessToken}` },
    }
  );

  if (!fullRes.ok) {
    const errText = await fullRes.text().catch(() => "");
    throw new DriveApiError(`Failed to stream Drive file (${fullRes.status}): ${errText}`, fullRes.status);
  }

  return fullRes;
}
