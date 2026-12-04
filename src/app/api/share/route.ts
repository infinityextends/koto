import { NextResponse } from "next/server";
import {
  createShareLink,
  listCollaborators,
  listShareLinks,
  revokeShareLink,
} from "@/lib/repositories/shareRepository";
import {
  CreateShareLinkSchema,
  RevokeShareLinkSchema,
} from "@/types/contracts";
import {
  errorResponse,
  parseJsonBody,
  requireAuthenticatedUser,
} from "../_utils";

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const tripId = searchParams.get("tripId");
    if (!tripId) {
      return NextResponse.json(
        { error: "tripId query parameter is required" },
        { status: 400 }
      );
    }

    const [links, collaborators] = await Promise.all([
      listShareLinks(auth.supabase, tripId),
      listCollaborators(auth.supabase, tripId),
    ]);

    return NextResponse.json({ links, collaborators });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request, CreateShareLinkSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const { link, rawToken } = await createShareLink(
      auth.supabase,
      auth.user.id,
      parsed.data
    );
    return NextResponse.json({ link, rawToken }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request, RevokeShareLinkSchema);
  if (!parsed.ok) return parsed.response;

  try {
    await revokeShareLink(auth.supabase, parsed.data.id, parsed.data.tripId);
    return NextResponse.json({ revoked: true });
  } catch (err) {
    return errorResponse(err);
  }
}
