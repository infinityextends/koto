import { NextResponse } from "next/server";
import { createTimelineItem } from "@/lib/repositories/timelineRepository";
import { CreateTimelineItemSchema } from "@/types/contracts";
import {
  errorResponse,
  parseJsonBody,
  requireAuthenticatedUser,
} from "../_utils";

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request, CreateTimelineItemSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const result = await createTimelineItem(auth.supabase, parsed.data);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
