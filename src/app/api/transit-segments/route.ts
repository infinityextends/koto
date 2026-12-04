import { NextResponse } from "next/server";
import { upsertTransitSegment } from "@/lib/repositories/timelineRepository";
import { UpsertTransitSegmentSchema } from "@/types/contracts";
import {
  errorResponse,
  parseJsonBody,
  requireAuthenticatedUser,
} from "../_utils";

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request, UpsertTransitSegmentSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const segment = await upsertTransitSegment(auth.supabase, parsed.data);
    return NextResponse.json({ segment }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
