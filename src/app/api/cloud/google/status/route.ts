import { NextResponse } from "next/server";
import { errorResponse, requireAuthenticatedUser } from "@/app/api/_utils";
import { isDriveOAuthConfigured } from "@/lib/cloud/googleDriveClient";
import {
  getCloudConnectionSummary,
  toCloudConnectionSummary,
} from "@/lib/repositories/cloudRepository";

export async function GET() {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  try {
    if (!isDriveOAuthConfigured()) {
      return NextResponse.json(toCloudConnectionSummary(null, false));
    }

    const summary = await getCloudConnectionSummary(auth.supabase, auth.user.id);
    return NextResponse.json(summary);
  } catch (err) {
    return errorResponse(err);
  }
}
