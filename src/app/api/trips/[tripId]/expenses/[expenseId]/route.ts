import { NextResponse } from "next/server";
import {
  deleteTripExpense,
  updateTripExpense,
} from "@/lib/repositories/expenseRepository";
import { UpdateExpenseSchema } from "@/types/contracts";
import {
  errorResponse,
  parseJsonBody,
  requireAuthenticatedUser,
} from "../../../../_utils";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ tripId: string; expenseId: string }> }
) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request, UpdateExpenseSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const { tripId, expenseId } = await context.params;
    const expense = await updateTripExpense(
      auth.supabase,
      tripId,
      expenseId,
      parsed.data
    );
    return NextResponse.json({ expense });
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes("split") ||
        err.message.includes("Percentages") ||
        err.message.includes("participant"))
    ) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    return errorResponse(err);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ tripId: string; expenseId: string }> }
) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  try {
    const { tripId, expenseId } = await context.params;
    await deleteTripExpense(auth.supabase, tripId, expenseId);
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return errorResponse(err);
  }
}
