import { NextResponse } from "next/server";
import { seedDemoJapanTrip } from "@/lib/repositories/tripRepository";
import { errorResponse, requireAuthenticatedUser } from "../../_utils";

export async function POST() {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  try {
    const trip = await seedDemoJapanTrip(auth.supabase, auth.user.id);
    return NextResponse.json({ trip }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
