import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/app/api/_utils";
import { DRIVE_OAUTH_STATE_COOKIE } from "@/app/api/cloud/google/connect/route";
import { ensureKotoRootFolder } from "@/lib/cloud/driveFolderService";
import {
  exchangeCodeForTokens,
  GOOGLE_DRIVE_SCOPES,
  isDriveOAuthConfigured,
  verifyDriveConnection,
  verifySignedOAuthState,
} from "@/lib/cloud/googleDriveClient";
import {
  getCloudConnection,
  upsertCloudConnection,
} from "@/lib/repositories/cloudRepository";
import { encryptSecret } from "@/lib/security/tokenCrypto";

function resolveAppOrigin(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  return new URL(request.url).origin;
}

function appendQueryParam(path: string, key: string, value: string): string {
  const sep = path.includes("?") ? "&" : "?";
  return `${path}${sep}${encodeURIComponent(key)}=${encodeURIComponent(value)}`;
}

export async function GET(request: Request) {
  const origin = resolveAppOrigin(request);
  if (!isDriveOAuthConfigured()) {
    return NextResponse.redirect(
      `${origin}/dashboard?drive=error&reason=not_configured`
    );
  }

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) {
    return NextResponse.redirect(`${origin}/login`);
  }

  const reqUrl = new URL(request.url);
  const oauthError = reqUrl.searchParams.get("error");
  const code = reqUrl.searchParams.get("code");
  const stateParam = reqUrl.searchParams.get("state");

  const cookieStore = await cookies();
  const cookieState = cookieStore.get(DRIVE_OAUTH_STATE_COOKIE)?.value ?? null;
  const verifiedState = verifySignedOAuthState(stateParam, cookieState, auth.user.id);
  const returnTo = verifiedState?.returnTo ?? "/dashboard";

  const clearCookie = (res: NextResponse) => {
    res.cookies.set(DRIVE_OAUTH_STATE_COOKIE, "", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
    });
    return res;
  };

  if (!verifiedState) {
    return clearCookie(
      NextResponse.redirect(
        `${origin}${appendQueryParam(returnTo, "drive", "invalid_state")}`
      )
    );
  }

  if (oauthError || !code) {
    return clearCookie(
      NextResponse.redirect(
        `${origin}${appendQueryParam(returnTo, "drive", oauthError ? "denied" : "missing_code")}`
      )
    );
  }

  try {
    const redirectUri = `${origin}/api/cloud/google/callback`;
    const tokens = await exchangeCodeForTokens({ code, redirectUri });

    const existing = await getCloudConnection(auth.supabase, auth.user.id);
    const refreshTokenEncrypted = tokens.refresh_token
      ? encryptSecret(tokens.refresh_token)
      : existing?.refresh_token_encrypted;

    if (!refreshTokenEncrypted) {
      return clearCookie(
        NextResponse.redirect(
          `${origin}${appendQueryParam(returnTo, "drive", "missing_refresh_token")}`
        )
      );
    }

    const verification = await verifyDriveConnection(tokens.access_token);
    const rootFolderId = await ensureKotoRootFolder({
      supabase: auth.supabase,
      userId: auth.user.id,
      accessToken: tokens.access_token,
      cachedRootFolderId: existing?.root_folder_id,
    });

    const expiresAt = new Date(Date.now() + tokens.expires_in * 1000).toISOString();
    const scopes = tokens.scope
      ? tokens.scope.split(" ").filter(Boolean)
      : [...GOOGLE_DRIVE_SCOPES];

    await upsertCloudConnection(auth.supabase, {
      userId: auth.user.id,
      accountEmail: verification.emailAddress,
      accountName: verification.displayName,
      accessTokenEncrypted: encryptSecret(tokens.access_token),
      refreshTokenEncrypted,
      tokenExpiresAt: expiresAt,
      scopes,
      rootFolderId,
      storageUsedBytes: verification.storageUsedBytes,
      storageLimitBytes: verification.storageLimitBytes,
      status: "verified",
    });

    return clearCookie(
      NextResponse.redirect(
        `${origin}${appendQueryParam(returnTo, "drive", "connected")}`
      )
    );
  } catch {
    return clearCookie(
      NextResponse.redirect(
        `${origin}${appendQueryParam(returnTo, "drive", "error")}`
      )
    );
  }
}
