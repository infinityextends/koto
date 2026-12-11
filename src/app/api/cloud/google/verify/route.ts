import { NextResponse } from "next/server";
import { errorResponse, requireAuthenticatedUser } from "@/app/api/_utils";
import { ensureKotoRootFolder } from "@/lib/cloud/driveFolderService";
import {
  DriveNeedsReauthError,
  getValidAccessToken,
  isDriveOAuthConfigured,
  verifyDriveConnection,
} from "@/lib/cloud/googleDriveClient";
import {
  toCloudConnectionSummary,
  updateCloudConnectionVerification,
} from "@/lib/repositories/cloudRepository";

export async function POST() {
  if (!isDriveOAuthConfigured()) {
    return NextResponse.json(
      { error: "Google Drive OAuth is not configured." },
      { status: 503 }
    );
  }

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  try {
    const { accessToken, connection } = await getValidAccessToken(
      auth.supabase,
      auth.user.id
    );
    const info = await verifyDriveConnection(accessToken);
    const rootFolderId = await ensureKotoRootFolder({
      supabase: auth.supabase,
      userId: auth.user.id,
      accessToken,
      cachedRootFolderId: connection.root_folder_id,
    });

    const updated = await updateCloudConnectionVerification(
      auth.supabase,
      auth.user.id,
      {
        accountEmail: info.emailAddress,
        accountName: info.displayName,
        storageUsedBytes: info.storageUsedBytes,
        storageLimitBytes: info.storageLimitBytes,
        rootFolderId,
      }
    );

    return NextResponse.json(toCloudConnectionSummary(updated, true));
  } catch (err) {
    if (err instanceof DriveNeedsReauthError) {
      return NextResponse.json(
        { error: err.message, needsReauth: true },
        { status: 401 }
      );
    }
    return errorResponse(err);
  }
}
