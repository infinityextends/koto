import { NextResponse } from "next/server";
import { z } from "zod";
import { claimShareLink } from "@/lib/security/shareAccess";
import {
  errorResponse,
  parseJsonBody,
  requireAuthenticatedUser,
} from "../../_utils";

const ClaimShareSchema = z.object({
  token: z.string().trim().min(1),
});

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request, ClaimShareSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const tripId = await claimShareLink(auth.supabase, parsed.data.token);
    if (!tripId) {
      return NextResponse.json(
        { error: "Share link is invalid, expired, or revoked" },
        { status: 404 }
      );
    }
    return NextResponse.json({ tripId });
  } catch (err) {
    return errorResponse(err);
  }
}
