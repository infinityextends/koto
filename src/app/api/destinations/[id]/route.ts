import { NextResponse } from "next/server";
import {
  deleteDestination,
  updateDestination,
} from "@/lib/repositories/destinationRepository";
import { UpdateDestinationSchema } from "@/types/contracts";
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

  const parsed = await parseJsonBody(request, UpdateDestinationSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const { id } = await context.params;
    const destination = await updateDestination(auth.supabase, id, parsed.data);
    return NextResponse.json({ destination });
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
    await deleteDestination(auth.supabase, id);
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return errorResponse(err);
  }
}
