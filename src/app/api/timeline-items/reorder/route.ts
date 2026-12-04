import { NextResponse } from "next/server";
import { reorderTimelineItems } from "@/lib/repositories/timelineRepository";
import { ReorderTimelineSchema } from "@/types/contracts";
import {
  errorResponse,
  parseJsonBody,
  requireAuthenticatedUser,
} from "../../_utils";

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request, ReorderTimelineSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const result = await reorderTimelineItems(auth.supabase, parsed.data);
    return NextResponse.json(result);
  } catch (err) {
    return errorResponse(err);
  }
}
