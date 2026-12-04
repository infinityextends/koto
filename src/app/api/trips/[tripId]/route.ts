import { NextResponse } from "next/server";
import {
  deleteTrip,
  getTripTree,
  updateTrip,
} from "@/lib/repositories/tripRepository";
import { UpdateTripSchema } from "@/types/contracts";
import {
  errorResponse,
  parseJsonBody,
  requireAuthenticatedUser,
} from "../../_utils";

export async function GET(
  _request: Request,
  context: { params: Promise<{ tripId: string }> }
) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  try {
    const { tripId } = await context.params;
    const trip = await getTripTree(auth.supabase, tripId, auth.user.id);
    if (!trip) {
      return NextResponse.json({ error: "Trip not found" }, { status: 404 });
    }
    return NextResponse.json({ trip });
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

  const parsed = await parseJsonBody(request, UpdateTripSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const { tripId } = await context.params;
    const trip = await updateTrip(auth.supabase, tripId, parsed.data);
    return NextResponse.json({ trip });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ tripId: string }> }
) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  try {
    const { tripId } = await context.params;
    await deleteTrip(auth.supabase, tripId);
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return errorResponse(err);
  }
}
