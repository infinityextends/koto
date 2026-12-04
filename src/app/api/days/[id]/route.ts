import { NextResponse } from "next/server";
import { deleteDay, updateDay } from "@/lib/repositories/dayRepository";
import { UpdateDaySchema } from "@/types/contracts";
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

  const parsed = await parseJsonBody(request, UpdateDaySchema);
  if (!parsed.ok) return parsed.response;

  try {
    const { id } = await context.params;
    const day = await updateDay(auth.supabase, id, parsed.data);
    return NextResponse.json({ day });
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
    await deleteDay(auth.supabase, id);
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return errorResponse(err);
  }
}
