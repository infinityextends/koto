import { NextResponse } from "next/server";
import {
  createTripMember,
  deleteOrDeactivateTripMember,
  listTripMembers,
  updateTripMember,
} from "@/lib/repositories/memberRepository";
import {
  CreateTripMemberSchema,
  UpdateTripMemberSchema,
} from "@/types/contracts";
import {
  errorResponse,
  parseJsonBody,
  requireAuthenticatedUser,
} from "../../../_utils";

export async function GET(
  request: Request,
  context: { params: Promise<{ tripId: string }> }
) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  try {
    const { tripId } = await context.params;
    const url = new URL(request.url);
    const includeInactive = url.searchParams.get("includeInactive") === "true";
    const members = await listTripMembers(auth.supabase, tripId, {
      includeInactive,
    });
    return NextResponse.json({ members });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ tripId: string }> }
) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request, CreateTripMemberSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const { tripId } = await context.params;
    const member = await createTripMember(auth.supabase, tripId, parsed.data);
    return NextResponse.json({ member }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ tripId: string }> }
) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const memberId = url.searchParams.get("memberId");
  if (!memberId) {
    return NextResponse.json(
      { error: "memberId query parameter is required" },
      { status: 400 }
    );
  }

  const parsed = await parseJsonBody(request, UpdateTripMemberSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const { tripId } = await context.params;
    const member = await updateTripMember(
      auth.supabase,
      tripId,
      memberId,
      parsed.data
    );
    return NextResponse.json({ member });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ tripId: string }> }
) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const memberId = url.searchParams.get("memberId");
  if (!memberId) {
    return NextResponse.json(
      { error: "memberId query parameter is required" },
      { status: 400 }
    );
  }

  try {
    const { tripId } = await context.params;
    const result = await deleteOrDeactivateTripMember(
      auth.supabase,
      tripId,
      memberId
    );
    return NextResponse.json(result);
  } catch (err) {
    return errorResponse(err);
  }
}
