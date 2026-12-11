import type { SupabaseClient } from "@supabase/supabase-js";
import { computeSplits } from "@/lib/domain/splitEngine";
import type {
  ExpenseSplitRow,
  TripExpenseRow,
  TripMemberRow,
} from "@/types/database";
import type {
  ExpenseCategory,
  SplitParticipantInput,
  SplitType,
  TripExpenseWithSplits,
} from "@/types/domain";

function hydrateExpenses(
  expenses: TripExpenseRow[],
  splits: ExpenseSplitRow[],
  members: TripMemberRow[]
): TripExpenseWithSplits[] {
  const memberMap = new Map(members.map((m) => [m.id, m]));
  const splitsByExpense = new Map<string, ExpenseSplitRow[]>();

  for (const s of splits) {
    const arr = splitsByExpense.get(s.expense_id) ?? [];
    arr.push(s);
    splitsByExpense.set(s.expense_id, arr);
  }

  return expenses.map((exp) => ({
    ...exp,
    splits: splitsByExpense.get(exp.id) ?? [],
    paid_by: memberMap.get(exp.paid_by_member_id) ?? null,
  }));
}

export async function listTripExpenses(
  supabase: SupabaseClient,
  tripId: string
): Promise<TripExpenseWithSplits[]> {
  const [expensesRes, splitsRes, membersRes] = await Promise.all([
    supabase
      .from("trip_expenses")
      .select("*")
      .eq("trip_id", tripId)
      .order("expense_date", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("expense_splits")
      .select("*")
      .eq("trip_id", tripId),
    supabase
      .from("trip_members")
      .select("*")
      .eq("trip_id", tripId),
  ]);

  if (expensesRes.error) throw new Error(expensesRes.error.message);
  if (splitsRes.error) throw new Error(splitsRes.error.message);
  if (membersRes.error) throw new Error(membersRes.error.message);

  return hydrateExpenses(
    (expensesRes.data ?? []) as TripExpenseRow[],
    (splitsRes.data ?? []) as ExpenseSplitRow[],
    (membersRes.data ?? []) as TripMemberRow[]
  );
}

export async function getTripExpense(
  supabase: SupabaseClient,
  tripId: string,
  expenseId: string
): Promise<TripExpenseWithSplits | null> {
  const [expenseRes, splitsRes, membersRes] = await Promise.all([
    supabase
      .from("trip_expenses")
      .select("*")
      .eq("trip_id", tripId)
      .eq("id", expenseId)
      .maybeSingle(),
    supabase
      .from("expense_splits")
      .select("*")
      .eq("trip_id", tripId)
      .eq("expense_id", expenseId),
    supabase
      .from("trip_members")
      .select("*")
      .eq("trip_id", tripId),
  ]);

  if (expenseRes.error) throw new Error(expenseRes.error.message);
  if (splitsRes.error) throw new Error(splitsRes.error.message);
  if (membersRes.error) throw new Error(membersRes.error.message);

  if (!expenseRes.data) return null;

  return hydrateExpenses(
    [expenseRes.data as TripExpenseRow],
    (splitsRes.data ?? []) as ExpenseSplitRow[],
    (membersRes.data ?? []) as TripMemberRow[]
  )[0];
}

export async function createTripExpense(
  supabase: SupabaseClient,
  tripId: string,
  userId: string,
  input: {
    day_id?: string | null;
    place_block_id?: string | null;
    transit_segment_id?: string | null;
    title: string;
    category?: ExpenseCategory;
    paid_by_member_id: string;
    amount_minor: number;
    currency?: string;
    fx_rate_to_base?: number;
    split_type?: SplitType;
    expense_date?: string;
    notes?: string | null;
    is_settlement?: boolean;
    receipt_photo_id?: string | null;
    participants: SplitParticipantInput[];
  }
): Promise<TripExpenseWithSplits> {
  const splitType = input.split_type ?? "equal";
  const currency = (input.currency ?? "JPY").toUpperCase();
  const category = input.category ?? "other";
  const fxRate = input.fx_rate_to_base ?? 1;

  const computedSplits = computeSplits(
    input.amount_minor,
    splitType,
    input.participants
  );

  const { data: expenseData, error: expenseErr } = await supabase
    .from("trip_expenses")
    .insert({
      trip_id: tripId,
      day_id: input.day_id ?? null,
      place_block_id: input.place_block_id ?? null,
      transit_segment_id: input.transit_segment_id ?? null,
      title: input.title,
      category,
      paid_by_member_id: input.paid_by_member_id,
      amount_minor: input.amount_minor,
      currency,
      fx_rate_to_base: fxRate,
      split_type: splitType,
      expense_date: input.expense_date ?? new Date().toISOString().slice(0, 10),
      notes: input.notes ?? null,
      is_settlement: input.is_settlement ?? false,
      receipt_photo_id: input.receipt_photo_id ?? null,
      created_by: userId,
    })
    .select("*")
    .single();

  if (expenseErr) throw new Error(expenseErr.message);
  const expense = expenseData as TripExpenseRow;

  const splitRows = computedSplits.map((s) => ({
    trip_id: tripId,
    expense_id: expense.id,
    member_id: s.memberId,
    share_amount_minor: s.shareAmountMinor,
    share_value: s.shareValue,
  }));

  const { error: splitsErr } = await supabase
    .from("expense_splits")
    .insert(splitRows);

  if (splitsErr) {
    // Compensating rollback to keep expense + splits atomic
    await supabase.from("trip_expenses").delete().eq("id", expense.id);
    throw new Error(splitsErr.message);
  }

  const hydrated = await getTripExpense(supabase, tripId, expense.id);
  if (!hydrated) {
    throw new Error("Failed to load created expense");
  }
  return hydrated;
}

export async function updateTripExpense(
  supabase: SupabaseClient,
  tripId: string,
  expenseId: string,
  patch: Partial<{
    day_id: string | null;
    place_block_id: string | null;
    transit_segment_id: string | null;
    title: string;
    category: ExpenseCategory;
    paid_by_member_id: string;
    amount_minor: number;
    currency: string;
    fx_rate_to_base: number;
    split_type: SplitType;
    expense_date: string;
    notes: string | null;
    is_settlement: boolean;
    receipt_photo_id: string | null;
    participants: SplitParticipantInput[];
  }>
): Promise<TripExpenseWithSplits> {
  const existing = await getTripExpense(supabase, tripId, expenseId);
  if (!existing) {
    throw new Error("Expense not found");
  }

  const nextAmountMinor = patch.amount_minor ?? existing.amount_minor;
  const nextSplitType = patch.split_type ?? existing.split_type;
  const shouldRecomputeSplits =
    patch.participants !== undefined ||
    patch.amount_minor !== undefined ||
    patch.split_type !== undefined;

  let nextComputedSplits = null;
  if (shouldRecomputeSplits) {
    const participants: SplitParticipantInput[] =
      patch.participants ??
      existing.splits.map((s) => ({
        memberId: s.member_id,
        exactAmountMinor: s.share_amount_minor,
        percentage: s.share_value ?? undefined,
        shares: s.share_value ?? undefined,
      }));

    nextComputedSplits = computeSplits(
      nextAmountMinor,
      nextSplitType,
      participants
    );
  }

  const { participants: _ignoredParticipants, ...expensePatch } = patch;
  void _ignoredParticipants;

  const updatePayload: Record<string, unknown> = {
    ...expensePatch,
    updated_at: new Date().toISOString(),
  };
  if (patch.currency) {
    updatePayload.currency = patch.currency.toUpperCase();
  }

  const { error: updateErr } = await supabase
    .from("trip_expenses")
    .update(updatePayload)
    .eq("trip_id", tripId)
    .eq("id", expenseId);

  if (updateErr) throw new Error(updateErr.message);

  if (nextComputedSplits) {
    const { error: deleteErr } = await supabase
      .from("expense_splits")
      .delete()
      .eq("trip_id", tripId)
      .eq("expense_id", expenseId);

    if (deleteErr) throw new Error(deleteErr.message);

    const splitRows = nextComputedSplits.map((s) => ({
      trip_id: tripId,
      expense_id: expenseId,
      member_id: s.memberId,
      share_amount_minor: s.shareAmountMinor,
      share_value: s.shareValue,
    }));

    const { error: insertErr } = await supabase
      .from("expense_splits")
      .insert(splitRows);

    if (insertErr) throw new Error(insertErr.message);
  }

  const hydrated = await getTripExpense(supabase, tripId, expenseId);
  if (!hydrated) {
    throw new Error("Failed to load updated expense");
  }
  return hydrated;
}

export async function deleteTripExpense(
  supabase: SupabaseClient,
  tripId: string,
  expenseId: string
): Promise<void> {
  const { error } = await supabase
    .from("trip_expenses")
    .delete()
    .eq("trip_id", tripId)
    .eq("id", expenseId);

  if (error) throw new Error(error.message);
}
