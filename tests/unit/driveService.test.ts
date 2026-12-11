// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { decryptSecret, encryptSecret } from "@/lib/security/tokenCrypto";
import {
  createResumableUploadSession,
  DriveNeedsReauthError,
  getValidAccessToken,
} from "@/lib/cloud/googleDriveClient";
import { ensureFolderChain } from "@/lib/cloud/driveFolderService";
import type { SupabaseClient } from "@supabase/supabase-js";

const TEST_HEX_KEY =
  "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

function createMockSupabase(initialConnection: Record<string, unknown> | null) {
  const updates: Array<{ table: string; payload: Record<string, unknown> }> = [];
  let connectionState = initialConnection ? { ...initialConnection } : null;

  const client = {
    from(table: string) {
      return {
        select() {
          return {
            eq() {
              return this;
            },
            maybeSingle: async () => ({
              data: table === "user_cloud_connections" ? connectionState : null,
              error: null,
            }),
          };
        },
        update(payload: Record<string, unknown>) {
          updates.push({ table, payload });
          if (table === "user_cloud_connections" && connectionState) {
            connectionState = { ...connectionState, ...payload };
          }
          return {
            eq() {
              return this;
            },
            select() {
              return {
                single: async () => ({
                  data: connectionState,
                  error: null,
                }),
              };
            },
            then(resolve: (val: { error: null }) => void) {
              resolve({ error: null });
            },
          };
        },
      };
    },
  };

  return {
    supabase: client as unknown as SupabaseClient,
    updates,
    getConnection: () => connectionState,
  };
}

describe("tokenCrypto (AES-256-GCM)", () => {
  const originalKey = process.env.CLOUD_TOKEN_ENCRYPTION_KEY;

  beforeEach(() => {
    process.env.CLOUD_TOKEN_ENCRYPTION_KEY = TEST_HEX_KEY;
  });

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.CLOUD_TOKEN_ENCRYPTION_KEY;
    } else {
      process.env.CLOUD_TOKEN_ENCRYPTION_KEY = originalKey;
    }
  });

  it("encrypts and decrypts secrets in a lossless round-trip", () => {
    const secret = "ya29.a0AfH6SMBx-test-oauth-token-12345";
    const encrypted = encryptSecret(secret);
    expect(encrypted).not.toContain(secret);
    expect(encrypted.split(".")).toHaveLength(3);
    expect(decryptSecret(encrypted)).toBe(secret);
  });

  it("rejects tampered ciphertext or authentication tag", () => {
    const encrypted = encryptSecret("sensitive-refresh-token");
    const [iv, tag, ciphertext] = encrypted.split(".");

    const flippedCipher =
      ciphertext.slice(0, -2) + (ciphertext.endsWith("AA") ? "BB" : "AA");
    expect(() => decryptSecret(`${iv}.${tag}.${flippedCipher}`)).toThrow();

    const flippedTag = tag.slice(0, -2) + (tag.endsWith("AA") ? "BB" : "AA");
    expect(() => decryptSecret(`${iv}.${flippedTag}.${ciphertext}`)).toThrow();
  });
});

describe("googleDriveClient & driveFolderService", () => {
  const originalEnv = { ...process.env };
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    process.env.CLOUD_TOKEN_ENCRYPTION_KEY = TEST_HEX_KEY;
    process.env.GOOGLE_CLIENT_ID = "test-client-id.apps.googleusercontent.com";
    process.env.GOOGLE_CLIENT_SECRET = "test-client-secret";
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("returns cached access token when expiry is more than 2 minutes away", async () => {
    const futureExpiry = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    const { supabase } = createMockSupabase({
      id: "conn-1",
      user_id: "user-1",
      provider: "google_drive",
      access_token_encrypted: encryptSecret("valid-access-token"),
      refresh_token_encrypted: encryptSecret("valid-refresh-token"),
      token_expires_at: futureExpiry,
      status: "verified",
      root_folder_id: "root-folder-1",
    });

    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    const res = await getValidAccessToken(supabase, "user-1");
    expect(res.accessToken).toBe("valid-access-token");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("refreshes access token when expiring within 2 minutes and persists re-encrypted token", async () => {
    const soonExpiry = new Date(Date.now() + 60 * 1000).toISOString();
    const { supabase, updates, getConnection } = createMockSupabase({
      id: "conn-1",
      user_id: "user-1",
      provider: "google_drive",
      access_token_encrypted: encryptSecret("old-access-token"),
      refresh_token_encrypted: encryptSecret("my-refresh-token"),
      token_expires_at: soonExpiry,
      status: "verified",
      root_folder_id: "root-folder-1",
    });

    const fetchSpy = vi.fn(async () =>
      new Response(
        JSON.stringify({
          access_token: "new-fresh-access-token",
          expires_in: 3600,
          token_type: "Bearer",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    const res = await getValidAccessToken(supabase, "user-1");
    expect(res.accessToken).toBe("new-fresh-access-token");
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(updates.length).toBeGreaterThan(0);

    const updatedConn = getConnection();
    expect(
      decryptSecret(updatedConn?.access_token_encrypted as string)
    ).toBe("new-fresh-access-token");
  });

  it("marks connection as needs_reauth on invalid_grant", async () => {
    const expired = new Date(Date.now() - 60 * 1000).toISOString();
    const { supabase, getConnection } = createMockSupabase({
      id: "conn-1",
      user_id: "user-1",
      provider: "google_drive",
      access_token_encrypted: encryptSecret("old-access"),
      refresh_token_encrypted: encryptSecret("revoked-refresh"),
      token_expires_at: expired,
      status: "verified",
      root_folder_id: null,
    });

    globalThis.fetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          error: "invalid_grant",
          error_description: "Token has been expired or revoked.",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      )
    ) as unknown as typeof fetch;

    await expect(getValidAccessToken(supabase, "user-1")).rejects.toThrow(
      DriveNeedsReauthError
    );
    expect(getConnection()?.status).toBe("needs_reauth");
  });

  it("sends Origin header and appProperties when initiating resumable upload session", async () => {
    let capturedHeaders: Record<string, string> = {};
    let capturedBody: Record<string, unknown> = {};

    globalThis.fetch = vi.fn(async (_url, init) => {
      capturedHeaders = (init?.headers ?? {}) as Record<string, string>;
      capturedBody = JSON.parse(String(init?.body ?? "{}"));
      return new Response(null, {
        status: 200,
        headers: {
          Location: "https://www.googleapis.com/upload/drive/v3/files?upload_id=abc123",
        },
      });
    }) as unknown as typeof fetch;

    const session = await createResumableUploadSession({
      accessToken: "token-123",
      folderId: "folder-xyz",
      fileName: "shibuya.jpg",
      mimeType: "image/jpeg",
      sizeBytes: 245760,
      origin: "https://koto.example.com",
      appProperties: { kotoTripId: "trip-1", kotoPlaceBlockId: "place-1" },
    });

    expect(session.uploadUrl).toBe(
      "https://www.googleapis.com/upload/drive/v3/files?upload_id=abc123"
    );
    expect(capturedHeaders.Origin).toBe("https://koto.example.com");
    expect(capturedHeaders["X-Upload-Content-Type"]).toBe("image/jpeg");
    expect(capturedHeaders["X-Upload-Content-Length"]).toBe("245760");
    expect(capturedBody.parents).toEqual(["folder-xyz"]);
    expect(capturedBody.appProperties).toEqual({
      kotoTripId: "trip-1",
      kotoPlaceBlockId: "place-1",
    });
  });

  it("resolves and caches folder chain and recreates if cached folder is trashed", async () => {
    const futureExpiry = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    const { supabase, updates } = createMockSupabase({
      id: "conn-1",
      user_id: "user-1",
      provider: "google_drive",
      access_token_encrypted: encryptSecret("access-123"),
      refresh_token_encrypted: encryptSecret("refresh-123"),
      token_expires_at: futureExpiry,
      status: "verified",
      root_folder_id: "cached-root-id",
    });

    let createdCounter = 0;
    globalThis.fetch = vi.fn(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";

      if (method === "GET" && url.includes("/files/cached-root-id")) {
        return new Response(
          JSON.stringify({
            id: "cached-root-id",
            trashed: false,
            mimeType: "application/vnd.google-apps.folder",
          }),
          { status: 200 }
        );
      }

      if (method === "GET" && url.includes("/files/trashed-trip-folder")) {
        return new Response(
          JSON.stringify({
            id: "trashed-trip-folder",
            trashed: true,
            mimeType: "application/vnd.google-apps.folder",
          }),
          { status: 200 }
        );
      }

      if (method === "GET" && url.includes("/files?")) {
        return new Response(JSON.stringify({ files: [] }), { status: 200 });
      }

      if (method === "POST" && url.includes("/files?")) {
        createdCounter += 1;
        const body = JSON.parse(String(init?.body ?? "{}"));
        return new Response(
          JSON.stringify({
            id: `new-folder-${createdCounter}`,
            name: body.name,
            mimeType: "application/vnd.google-apps.folder",
            trashed: false,
          }),
          { status: 200 }
        );
      }

      return new Response("Not found", { status: 404 });
    }) as unknown as typeof fetch;

    const result = await ensureFolderChain({
      supabase,
      userId: "user-1",
      trip: {
        id: "trip-1",
        title: "Japan Autumn",
        drive_folder_id: "trashed-trip-folder",
      },
      destination: {
        id: "dest-1",
        name: "Tokyo",
        drive_folder_id: null,
      },
      placeBlock: {
        id: "place-1",
        title: "Shibuya Sky",
        drive_folder_id: null,
      },
    });

    expect(result.rootFolderId).toBe("cached-root-id");
    expect(result.tripFolderId).toBe("new-folder-1");
    expect(result.destinationFolderId).toBe("new-folder-2");
    expect(result.placeFolderId).toBe("new-folder-3");
    expect(result.targetFolderId).toBe("new-folder-3");
    expect(result.folderPathLabel).toBe(
      "Drive › Koto Trips › Japan Autumn › Tokyo › Shibuya Sky"
    );
    expect(updates.some((u) => u.table === "trips")).toBe(true);
    expect(updates.some((u) => u.table === "destinations")).toBe(true);
    expect(updates.some((u) => u.table === "place_blocks")).toBe(true);
  });
});
