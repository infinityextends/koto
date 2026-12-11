"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Copy,
  Pencil,
  Plus,
  Receipt,
  Trash2,
  Wallet,
} from "lucide-react";
import { Badge, Button, Card, EmptyState, toast } from "@/components/ui";
import {
  computeMemberBalances,
  formatMinorAmount,
  getCurrencyMinorFactor,
  normalizeCurrency,
  simplifyDebts,
} from "@/lib/domain/splitEngine";
import type { TripSplitsViewProps } from "@/types/contracts";
import {
  EXPENSE_CATEGORIES,
  type ExpenseCategory,
  type SettlementTransfer,
  type TripExpenseWithSplits,
} from "@/types/domain";
import { ExpenseSplitModal } from "./ExpenseSplitModal";

export function TripSplitsView({
  tripId,
  baseCurrency,
  members,
  expenses,
  readOnly = false,
  onRefresh,
}: TripSplitsViewProps) {
  const normalizedBase = normalizeCurrency(baseCurrency);
  const [currencyMode, setCurrencyMode] = useState<
    "per_currency" | "base_currency"
  >("per_currency");
  const [categoryFilter, setCategoryFilter] = useState<"all" | ExpenseCategory>(
    "all"
  );
  const [memberFilter, setMemberFilter] = useState<string>("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] =
    useState<TripExpenseWithSplits | null>(null);
  const [settlingKey, setSettlingKey] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const memberMap = useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members]
  );

  const balances = useMemo(
    () =>
      computeMemberBalances(members, expenses, {
        mode: currencyMode,
        baseCurrency: normalizedBase,
      }),
    [members, expenses, currencyMode, normalizedBase]
  );

  const transfers = useMemo(() => simplifyDebts(balances), [balances]);

  const nonSettlementExpenses = useMemo(
    () => expenses.filter((e) => !e.is_settlement),
    [expenses]
  );

  const totalSpendByCurrency = useMemo(() => {
    if (currencyMode === "base_currency") {
      const baseFactor = getCurrencyMinorFactor(normalizedBase);
      let total = 0;
      for (const exp of nonSettlementExpenses) {
        const expCur = normalizeCurrency(exp.currency);
        if (expCur === normalizedBase) {
          total += exp.amount_minor;
        } else {
          const expFactor = getCurrencyMinorFactor(expCur);
          const fx = exp.fx_rate_to_base > 0 ? exp.fx_rate_to_base : 1;
          total += Math.round((exp.amount_minor / expFactor) * fx * baseFactor);
        }
      }
      return [{ currency: normalizedBase, amountMinor: total }];
    }

    const byCur = new Map<string, number>();
    for (const exp of nonSettlementExpenses) {
      const cur = normalizeCurrency(exp.currency);
      byCur.set(cur, (byCur.get(cur) ?? 0) + exp.amount_minor);
    }
    return Array.from(byCur.entries()).map(([currency, amountMinor]) => ({
      currency,
      amountMinor,
    }));
  }, [nonSettlementExpenses, currencyMode, normalizedBase]);

  const filteredExpenses = useMemo(() => {
    return expenses.filter((exp) => {
      if (categoryFilter !== "all" && exp.category !== categoryFilter) {
        return false;
      }
      if (memberFilter !== "all") {
        const involved =
          exp.paid_by_member_id === memberFilter ||
          exp.splits.some((s) => s.member_id === memberFilter);
        if (!involved) return false;
      }
      return true;
    });
  }, [expenses, categoryFilter, memberFilter]);

  const handleCopyHandle = async (handle: string, name: string) => {
    try {
      await navigator.clipboard.writeText(handle);
      toast({
        title: `Copied ${name}'s payment handle`,
        description: handle,
        variant: "success",
      });
    } catch {
      toast({ title: "Could not copy handle", variant: "error" });
    }
  };

  const handleMarkSettled = async (transfer: SettlementTransfer) => {
    const from = memberMap.get(transfer.fromMemberId);
    const to = memberMap.get(transfer.toMemberId);
    if (!from || !to) return;

    const key = `${transfer.fromMemberId}-${transfer.toMemberId}-${transfer.currency}`;
    setSettlingKey(key);
    try {
      const res = await fetch(`/api/trips/${tripId}/expenses`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `Settlement: ${from.display_name} → ${to.display_name}`,
          category: "settlement",
          paid_by_member_id: transfer.fromMemberId,
          amount_minor: transfer.amountMinor,
          currency: transfer.currency,
          fx_rate_to_base: 1,
          split_type: "exact",
          is_settlement: true,
          participants: [
            {
              memberId: transfer.toMemberId,
              exactAmountMinor: transfer.amountMinor,
            },
          ],
        }),
      });

      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error ?? "Failed to record settlement");
      }

      toast({
        title: "Marked as settled",
        description: `${from.display_name} → ${to.display_name} (${formatMinorAmount(transfer.amountMinor, transfer.currency)})`,
        variant: "success",
      });
      onRefresh?.();
    } catch (err) {
      toast({
        title: "Could not record settlement",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    } finally {
      setSettlingKey(null);
    }
  };

  const handleDeleteExpense = async (expenseId: string) => {
    setDeletingId(expenseId);
    try {
      const res = await fetch(`/api/trips/${tripId}/expenses/${expenseId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error ?? "Failed to delete expense");
      }
      toast({ title: "Expense deleted", variant: "success" });
      onRefresh?.();
    } catch (err) {
      toast({
        title: "Could not delete expense",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    } finally {
      setDeletingId(null);
    }
  };

  if (members.filter((m) => m.is_active).length === 0) {
    return (
      <EmptyState
        icon={<Wallet className="h-5 w-5" strokeWidth={1.5} />}
        title="Add trip companions to start splitting"
        description="Use the Companions bar above to add everyone joining this trip, then log shared expenses and settle up cleanly."
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-editorial text-2xl font-medium text-[#1F1E1C]">
            Expenses & Splits
          </h2>
          <p className="text-sm text-[#5C5952]">
            Shared ledger with automatic debt simplification
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-[10px] border border-[#DDD8CC] bg-[#F4F2EC] p-0.5">
            <button
              type="button"
              onClick={() => setCurrencyMode("per_currency")}
              className={`rounded-[8px] px-3 py-1.5 text-xs font-medium transition-colors ${
                currencyMode === "per_currency"
                  ? "bg-[#FFFFFF] text-[#1F1E1C] shadow-xs"
                  : "text-[#5C5952] hover:text-[#1F1E1C]"
              }`}
            >
              Per Currency
            </button>
            <button
              type="button"
              onClick={() => setCurrencyMode("base_currency")}
              className={`rounded-[8px] px-3 py-1.5 text-xs font-medium transition-colors ${
                currencyMode === "base_currency"
                  ? "bg-[#FFFFFF] text-[#1F1E1C] shadow-xs"
                  : "text-[#5C5952] hover:text-[#1F1E1C]"
              }`}
            >
              Unified ({normalizedBase})
            </button>
          </div>

          {!readOnly ? (
            <Button
              size="sm"
              onClick={() => {
                setEditingExpense(null);
                setModalOpen(true);
              }}
              iconLeft={<Plus className="h-4 w-4" strokeWidth={1.5} />}
            >
              Add Expense
            </Button>
          ) : null}
        </div>
      </div>

      {/* 1. Overview Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-[#8C887E]">
            Total Trip Spend
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {totalSpendByCurrency.length === 0 ? (
              <span className="font-mono text-xl font-semibold tabular-nums text-[#1F1E1C]">
                {formatMinorAmount(0, normalizedBase)}
              </span>
            ) : (
              totalSpendByCurrency.map((item) => (
                <span
                  key={item.currency}
                  className="font-mono text-xl font-semibold tabular-nums text-[#1F1E1C]"
                >
                  {formatMinorAmount(item.amountMinor, item.currency)}
                </span>
              ))
            )}
          </div>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-[#8C887E]">
            Settlements Needed
          </p>
          <p className="mt-2 font-mono text-xl font-semibold tabular-nums text-[#1F1E1C]">
            {transfers.length}{" "}
            <span className="text-sm font-normal text-[#5C5952]">
              transfer{transfers.length === 1 ? "" : "s"}
            </span>
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-[#8C887E]">
            Ledger Entries
          </p>
          <p className="mt-2 font-mono text-xl font-semibold tabular-nums text-[#1F1E1C]">
            {nonSettlementExpenses.length}{" "}
            <span className="text-sm font-normal text-[#5C5952]">
              expense{nonSettlementExpenses.length === 1 ? "" : "s"}
            </span>
          </p>
        </Card>
      </div>

      {/* 2. Simplified Settlements ("Who Pays Whom") */}
      <Card className="p-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="font-editorial text-lg font-medium text-[#1F1E1C]">
            Who Pays Whom
          </h3>
          <span className="text-xs text-[#8C887E]">
            Minimum cash-flow settlement
          </span>
        </div>

        {transfers.length === 0 ? (
          <div className="flex items-center gap-2.5 rounded-[12px] border border-[#CEE0D5] bg-[#EBF2EE] px-4 py-3 text-sm text-[#38664D]">
            <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span>Everyone is settled up — no pending transfers.</span>
          </div>
        ) : (
          <div className="space-y-2.5">
            {transfers.map((t) => {
              const from = memberMap.get(t.fromMemberId);
              const to = memberMap.get(t.toMemberId);
              if (!from || !to) return null;
              const key = `${t.fromMemberId}-${t.toMemberId}-${t.currency}`;

              return (
                <div
                  key={key}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[#E8E4DA] bg-[#F7F5EF] px-4 py-3"
                >
                  <div className="flex flex-wrap items-center gap-2 text-sm text-[#1F1E1C]">
                    <span className="font-medium">
                      {from.avatar_emoji || "✦"} {from.display_name}
                    </span>
                    <ArrowRight
                      className="h-3.5 w-3.5 text-[#8C887E]"
                      strokeWidth={1.5}
                    />
                    <span className="font-medium">
                      {to.avatar_emoji || "✦"} {to.display_name}
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-[#C96442]">
                      {formatMinorAmount(t.amountMinor, t.currency)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {to.payment_handle ? (
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyHandle(to.payment_handle!, to.display_name)
                        }
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1 font-mono text-xs text-[#5C5952] transition-colors hover:bg-[#EFECE3] hover:text-[#1F1E1C]"
                      >
                        <Copy className="h-3 w-3" strokeWidth={1.5} />
                        <span>{to.payment_handle}</span>
                      </button>
                    ) : null}

                    {!readOnly ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={settlingKey === key}
                        onClick={() => handleMarkSettled(t)}
                      >
                        Mark Settled
                      </Button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* 3. Member Breakdown Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {members
          .filter((m) => m.is_active)
          .map((member) => {
            const memberBalances = balances.filter(
              (b) => b.memberId === member.id
            );

            return (
              <Card key={member.id} subtle className="p-3.5 space-y-2">
                <div className="flex items-center gap-2">
                  <span
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full text-xs"
                    style={{ backgroundColor: member.avatar_color || "#F9EAE4" }}
                  >
                    {member.avatar_emoji || "✦"}
                  </span>
                  <span className="text-sm font-medium text-[#1F1E1C] truncate">
                    {member.display_name}
                  </span>
                </div>

                {memberBalances.length === 0 ? (
                  <p className="font-mono text-xs tabular-nums text-[#8C887E]">
                    {formatMinorAmount(0, normalizedBase)}
                  </p>
                ) : (
                  <div className="space-y-1">
                    {memberBalances.map((b) => {
                      const isPositive = b.netBalanceMinor > 0;
                      const isNegative = b.netBalanceMinor < 0;
                      return (
                        <div
                          key={b.currency}
                          className="flex items-center justify-between text-xs"
                        >
                          <span className="text-[#8C887E]">
                            Paid{" "}
                            <span className="font-mono tabular-nums text-[#5C5952]">
                              {formatMinorAmount(b.totalPaidMinor, b.currency)}
                            </span>
                          </span>
                          <span
                            className={`font-mono font-semibold tabular-nums ${
                              isPositive
                                ? "text-[#38664D]"
                                : isNegative
                                  ? "text-[#C96442]"
                                  : "text-[#8C887E]"
                            }`}
                          >
                            {formatMinorAmount(b.netBalanceMinor, b.currency, {
                              showSign: true,
                            })}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            );
          })}
      </div>

      {/* 4. Filterable Expense Ledger */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-editorial text-lg font-medium text-[#1F1E1C]">
            Expense Ledger
          </h3>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as "all" | ExpenseCategory)
              }
              className="rounded-[10px] border border-[#DDD8CC] bg-[#FAF9F5] px-2.5 py-1.5 text-xs text-[#1F1E1C] focus:border-[#C96442] focus:outline-none"
            >
              <option value="all">All categories</option>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c.charAt(0).toUpperCase() + c.slice(1)}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by member"
              value={memberFilter}
              onChange={(e) => setMemberFilter(e.target.value)}
              className="rounded-[10px] border border-[#DDD8CC] bg-[#FAF9F5] px-2.5 py-1.5 text-xs text-[#1F1E1C] focus:border-[#C96442] focus:outline-none"
            >
              <option value="all">All members</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.display_name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredExpenses.length === 0 ? (
          <EmptyState
            icon={<Receipt className="h-5 w-5" strokeWidth={1.5} />}
            title="No expenses logged yet"
            description="Record meals, transit tickets, or stays to track who paid and split costs fairly."
          />
        ) : (
          <div className="divide-y divide-[#E8E4DA]">
            {filteredExpenses.map((exp) => {
              const payer =
                exp.paid_by ?? memberMap.get(exp.paid_by_member_id) ?? null;

              return (
                <div
                  key={exp.id}
                  className="flex flex-wrap items-start justify-between gap-3 py-3.5 first:pt-1 last:pb-1"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={exp.is_settlement ? "accent" : "subtle"}
                      >
                        {exp.category}
                      </Badge>
                      <span className="font-medium text-sm text-[#1F1E1C]">
                        {exp.title}
                      </span>
                      <span className="font-mono text-xs tabular-nums text-[#8C887E]">
                        {exp.expense_date}
                      </span>
                    </div>

                    <p className="text-xs text-[#5C5952]">
                      Paid by{" "}
                      <span className="font-medium text-[#1F1E1C]">
                        {payer
                          ? `${payer.avatar_emoji || "✦"} ${payer.display_name}`
                          : "Member"}
                      </span>
                      {" · "}
                      Split ({exp.split_type}) among {exp.splits.length}
                    </p>

                    {exp.splits.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {exp.splits.map((s) => {
                          const m = memberMap.get(s.member_id);
                          return (
                            <span
                              key={s.id}
                              className="inline-flex items-center gap-1 rounded-md bg-[#F7F5EF] px-2 py-0.5 text-[11px] text-[#5C5952]"
                            >
                              <span>{m?.display_name ?? "Member"}</span>
                              <span className="font-mono tabular-nums text-[#1F1E1C]">
                                {formatMinorAmount(
                                  s.share_amount_minor,
                                  exp.currency
                                )}
                              </span>
                            </span>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <p className="font-mono text-sm font-semibold tabular-nums text-[#1F1E1C]">
                        {formatMinorAmount(exp.amount_minor, exp.currency)}
                      </p>
                      {normalizeCurrency(exp.currency) !== normalizedBase &&
                      exp.fx_rate_to_base > 0 ? (
                        <p className="font-mono text-[11px] tabular-nums text-[#8C887E]">
                          ≈{" "}
                          {formatMinorAmount(
                            Math.round(
                              (exp.amount_minor /
                                getCurrencyMinorFactor(exp.currency)) *
                                exp.fx_rate_to_base *
                                getCurrencyMinorFactor(normalizedBase)
                            ),
                            normalizedBase
                          )}
                        </p>
                      ) : null}
                    </div>

                    {!readOnly ? (
                      <div className="flex items-center gap-1">
                        {!exp.is_settlement ? (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingExpense(exp);
                              setModalOpen(true);
                            }}
                            aria-label="Edit expense"
                            className="rounded-lg p-1.5 text-[#8C887E] transition-colors hover:bg-[#EFECE3] hover:text-[#1F1E1C]"
                          >
                            <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
                          </button>
                        ) : null}
                        <button
                          type="button"
                          disabled={deletingId === exp.id}
                          onClick={() => handleDeleteExpense(exp.id)}
                          aria-label="Delete expense"
                          className="rounded-lg p-1.5 text-[#8C887E] transition-colors hover:bg-[#FDF0ED] hover:text-[#A63A26] disabled:opacity-40"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <ExpenseSplitModal
        tripId={tripId}
        baseCurrency={normalizedBase}
        members={members}
        open={modalOpen}
        onOpenChange={setModalOpen}
        editingExpense={editingExpense}
        onSaved={onRefresh}
      />
    </div>
  );
}
