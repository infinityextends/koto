import { NextResponse } from "next/server";
import { errorResponse, requireAuthenticatedUser } from "@/app/api/_utils";
import {
  buildGoogleOAuthUrl,
  createSignedOAuthState,
  isDriveOAuthConfigured,
  sanitizeReturnTo,
} from "@/lib/cloud/googleDriveClient";

export const DRIVE_OAUTH_STATE_COOKIE = "koto_drive_oauth_state";

function resolveAppOrigin(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  return new URL(request.url).origin;
}

export async function GET(request: Request) {
  if (!isDriveOAuthConfigured()) {
    return NextResponse.json(
      {
        error:
          "Google Drive OAuth is not configured. Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and CLOUD_TOKEN_ENCRYPTION_KEY in .env.local.",
      },
      { status: 503 }
    );
  }

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  try {
    const reqUrl = new URL(request.url);
    const returnTo = sanitizeReturnTo(reqUrl.searchParams.get("returnTo"));
    const state = createSignedOAuthState({
      userId: auth.user.id,
      returnTo,
    });
    const redirectUri = `${resolveAppOrigin(request)}/api/cloud/google/callback`;
    const authUrl = buildGoogleOAuthUrl({ redirectUri, state });

    const response = NextResponse.redirect(authUrl);
    response.cookies.set(DRIVE_OAUTH_STATE_COOKIE, state, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 600,
    });
    return response;
  } catch (err) {
    return errorResponse(err);
  }
}
