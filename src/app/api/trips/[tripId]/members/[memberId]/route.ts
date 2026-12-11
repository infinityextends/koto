import { NextResponse } from "next/server";
import {
  deleteOrDeactivateTripMember,
  updateTripMember,
} from "@/lib/repositories/memberRepository";
import { UpdateTripMemberSchema } from "@/types/contracts";
import {
  errorResponse,
  parseJsonBody,
  requireAuthenticatedUser,
} from "../../../../_utils";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ tripId: string; memberId: string }> }
) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request, UpdateTripMemberSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const { tripId, memberId } = await context.params;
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
  _request: Request,
  context: { params: Promise<{ tripId: string; memberId: string }> }
) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  try {
    const { tripId, memberId } = await context.params;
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
