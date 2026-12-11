import { NextResponse } from "next/server";
import {
  createTripExpense,
  deleteTripExpense,
  listTripExpenses,
  updateTripExpense,
} from "@/lib/repositories/expenseRepository";
import {
  CreateExpenseSchema,
  UpdateExpenseSchema,
} from "@/types/contracts";
import {
  errorResponse,
  parseJsonBody,
  requireAuthenticatedUser,
} from "../../../_utils";

export async function GET(
  _request: Request,
  context: { params: Promise<{ tripId: string }> }
) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  try {
    const { tripId } = await context.params;
    const expenses = await listTripExpenses(auth.supabase, tripId);
    return NextResponse.json({ expenses });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ tripId: string }> }
) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request, CreateExpenseSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const { tripId } = await context.params;
    const expense = await createTripExpense(
      auth.supabase,
      tripId,
      auth.user.id,
      parsed.data
    );
    return NextResponse.json({ expense }, { status: 201 });
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes("split") ||
        err.message.includes("Percentages") ||
        err.message.includes("participant") ||
        err.message.includes("Share weight"))
    ) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    return errorResponse(err);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ tripId: string }> }
) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const expenseId = url.searchParams.get("expenseId");
  if (!expenseId) {
    return NextResponse.json(
      { error: "expenseId query parameter is required" },
      { status: 400 }
    );
  }

  const parsed = await parseJsonBody(request, UpdateExpenseSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const { tripId } = await context.params;
    const expense = await updateTripExpense(
      auth.supabase,
      tripId,
      expenseId,
      parsed.data
    );
    return NextResponse.json({ expense });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ tripId: string }> }
) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const expenseId = url.searchParams.get("expenseId");
  if (!expenseId) {
    return NextResponse.json(
      { error: "expenseId query parameter is required" },
      { status: 400 }
    );
  }

  try {
    const { tripId } = await context.params;
    await deleteTripExpense(auth.supabase, tripId, expenseId);
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return errorResponse(err);
  }
}
