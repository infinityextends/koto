import { NextResponse } from "next/server";
import {
  deleteTimelineItem,
  updateTimelineItem,
} from "@/lib/repositories/timelineRepository";
import { UpdateTimelineItemSchema } from "@/types/contracts";
import {
  errorResponse,
  parseJsonBody,
  requireAuthenticatedUser,
} from "../../_utils";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request, UpdateTimelineItemSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const { id } = await context.params;
    const item = await updateTimelineItem(auth.supabase, id, parsed.data);
    return NextResponse.json({ item });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const result = await deleteTimelineItem(auth.supabase, id);
    return NextResponse.json({ deleted: true, ...result });
  } catch (err) {
    return errorResponse(err);
  }
}
