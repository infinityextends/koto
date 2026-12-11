import { NextResponse } from "next/server";
import { errorResponse, requireAuthenticatedUser } from "@/app/api/_utils";
import { revokeGoogleToken } from "@/lib/cloud/googleDriveClient";
import {
  deleteCloudConnection,
  getCloudConnection,
} from "@/lib/repositories/cloudRepository";
import { decryptSecret } from "@/lib/security/tokenCrypto";

export async function DELETE() {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  try {
    const existing = await getCloudConnection(auth.supabase, auth.user.id);
    if (existing) {
      try {
        const tokenToRevoke = decryptSecret(existing.refresh_token_encrypted);
        await revokeGoogleToken(tokenToRevoke);
      } catch {
        // Proceed with local deletion even if Google revocation fails or token was already revoked.
      }
      await deleteCloudConnection(auth.supabase, auth.user.id);
    }

    return NextResponse.json({ disconnected: true });
  } catch (err) {
    return errorResponse(err);
  }
}
