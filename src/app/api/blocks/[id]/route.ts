import { NextResponse } from "next/server";
import { deleteBlock, updateBlock } from "@/lib/repositories/blockRepository";
import { UpdatePlaceBlockSchema } from "@/types/contracts";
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

  const parsed = await parseJsonBody(request, UpdatePlaceBlockSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const { id } = await context.params;
    const block = await updateBlock(auth.supabase, id, parsed.data);
    return NextResponse.json({ block });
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
    await deleteBlock(auth.supabase, id);
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return errorResponse(err);
  }
}
