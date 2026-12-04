import { NextResponse } from "next/server";
import { createTrip, listTrips } from "@/lib/repositories/tripRepository";
import { CreateTripSchema } from "@/types/contracts";
import {
  errorResponse,
  parseJsonBody,
  requireAuthenticatedUser,
} from "../_utils";

export async function GET() {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  try {
    const trips = await listTrips(auth.supabase);
    return NextResponse.json({ trips });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request, CreateTripSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const trip = await createTrip(auth.supabase, auth.user.id, parsed.data);
    return NextResponse.json({ trip }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
