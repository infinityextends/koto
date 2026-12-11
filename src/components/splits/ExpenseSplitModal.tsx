"use client";

import { useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button, Dialog, Input, Select, toast } from "@/components/ui";
import {
  computeSplits,
  formatMinorAmount,
  fromMinorUnits,
  getCurrencyDecimals,
  normalizeCurrency,
  toMinorUnits,
} from "@/lib/domain/splitEngine";
import type { ExpenseSplitModalProps } from "@/types/contracts";
import {
  EXPENSE_CATEGORIES,
  type ExpenseCategory,
  type SplitParticipantInput,
  type SplitType,
} from "@/types/domain";

const CURRENCY_OPTIONS = [
  "JPY",
  "INR",
  "USD",
  "EUR",
  "GBP",
  "SGD",
  "THB",
  "KRW",
  "AUD",
  "CAD",
];

const SPLIT_TABS: Array<{ id: SplitType; label: string }> = [
  { id: "equal", label: "Equal" },
  { id: "exact", label: "Exact" },
  { id: "percentage", label: "Percent (%)" },
  { id: "shares", label: "Shares (1x, 2x)" },
];

export function ExpenseSplitModal({
  tripId,
  baseCurrency,
  members,
  open,
  onOpenChange,
  initialValues,
  editingExpense,
  onSaved,
}: ExpenseSplitModalProps) {
  const activeMembers = useMemo(
    () => members.filter((m) => m.is_active),
    [members]
  );

  const [title, setTitle] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [currency, setCurrency] = useState(normalizeCurrency(baseCurrency));
  const [fxRateInput, setFxRateInput] = useState("1");
  const [fetchingFx, setFetchingFx] = useState(false);
  const [fxHint, setFxHint] = useState<string | null>(null);
  const [category, setCategory] = useState<ExpenseCategory>("food");
  const [paidByMemberId, setPaidByMemberId] = useState("");
  const [expenseDate, setExpenseDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [notes, setNotes] = useState("");
  const [splitType, setSplitType] = useState<SplitType>("equal");

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [exactMajorMap, setExactMajorMap] = useState<Record<string, string>>({});
  const [percentMap, setPercentMap] = useState<Record<string, string>>({});
  const [sharesMap, setSharesMap] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const syncKey = open
    ? `${editingExpense?.id ?? "new"}:${editingExpense?.updated_at ?? ""}:${initialValues?.title ?? ""}:${initialValues?.amountMinor ?? ""}:${initialValues?.currency ?? ""}:${baseCurrency}`
    : "";
  const [prevSyncKey, setPrevSyncKey] = useState("");

  if (syncKey && syncKey !== prevSyncKey) {
    setPrevSyncKey(syncKey);
    const allIds = activeMembers.map((m) => m.id);
    if (editingExpense) {
      const cur = normalizeCurrency(editingExpense.currency);
      setTitle(editingExpense.title);
      setCurrency(cur);
      setAmountInput(
        String(fromMinorUnits(editingExpense.amount_minor, cur))
      );
      setFxRateInput(String(editingExpense.fx_rate_to_base || 1));
      setCategory(editingExpense.category);
      setPaidByMemberId(editingExpense.paid_by_member_id);
      setExpenseDate(editingExpense.expense_date);
      setNotes(editingExpense.notes ?? "");
      setSplitType(editingExpense.split_type);

      const splitIds = new Set(editingExpense.splits.map((s) => s.member_id));
      setSelectedIds(splitIds.size > 0 ? splitIds : new Set(allIds));

      const nextExact: Record<string, string> = {};
      const nextPct: Record<string, string> = {};
      const nextShares: Record<string, string> = {};
      for (const s of editingExpense.splits) {
        nextExact[s.member_id] = String(
          fromMinorUnits(s.share_amount_minor, cur)
        );
        if (editingExpense.split_type === "percentage" && s.share_value != null) {
          nextPct[s.member_id] = String(s.share_value);
        }
        if (editingExpense.split_type === "shares" && s.share_value != null) {
          nextShares[s.member_id] = String(s.share_value);
        }
      }
      setExactMajorMap(nextExact);
      setPercentMap(nextPct);
      setSharesMap(nextShares);
      setFxHint(null);
    } else {
      const initCur = normalizeCurrency(initialValues?.currency ?? baseCurrency);
      setTitle(initialValues?.title ?? "");
      setCurrency(initCur);
      setAmountInput(
        initialValues?.amountMinor != null
          ? String(fromMinorUnits(initialValues.amountMinor, initCur))
          : ""
      );
      setFxRateInput("1");
      setCategory(initialValues?.category ?? "food");
      setPaidByMemberId(allIds[0] ?? "");
      setExpenseDate(new Date().toISOString().slice(0, 10));
      setNotes("");
      setSplitType("equal");
      setSelectedIds(new Set(allIds));

      const evenPct =
        allIds.length > 0 ? (100 / allIds.length).toFixed(2) : "0";
      const defaultPct: Record<string, string> = {};
      const defaultShares: Record<string, string> = {};
      for (const id of allIds) {
        defaultPct[id] = evenPct;
        defaultShares[id] = "1";
      }
      setExactMajorMap({});
      setPercentMap(defaultPct);
      setSharesMap(defaultShares);
      setFxHint(null);
    }
  } else if (!open && prevSyncKey !== "") {
    setPrevSyncKey("");
  }

  const parsedMajorAmount = Number.parseFloat(amountInput);
  const amountMinor =
    Number.isFinite(parsedMajorAmount) && parsedMajorAmount > 0
      ? toMinorUnits(parsedMajorAmount, currency)
      : 0;

  const normalizedBase = normalizeCurrency(baseCurrency);
  const needsFx = normalizeCurrency(currency) !== normalizedBase;

  const handleFetchLiveRate = async () => {
    setFetchingFx(true);
    setFxHint(null);
    try {
      const res = await fetch(
        `/api/fx/rate?from=${encodeURIComponent(currency)}&to=${encodeURIComponent(normalizedBase)}`
      );
      const data = (await res.json()) as {
        rate: number | null;
        fallback?: boolean;
        error?: string;
      };
      if (data.rate && data.rate > 0) {
        setFxRateInput(String(data.rate));
        setFxHint(`Live rate: 1 ${currency} = ${data.rate} ${normalizedBase}`);
      } else {
        setFxHint(data.error ?? "Live rate unavailable; enter custom rate");
      }
    } catch {
      setFxHint("Offline — enter custom rate manually");
    } finally {
      setFetchingFx(false);
    }
  };

  const participantsInput: SplitParticipantInput[] = useMemo(() => {
    if (splitType === "equal") {
      return activeMembers
        .filter((m) => selectedIds.has(m.id))
        .map((m) => ({ memberId: m.id }));
    }
    if (splitType === "exact") {
      return activeMembers.map((m) => {
        const val = Number.parseFloat(exactMajorMap[m.id] || "0");
        return {
          memberId: m.id,
          exactAmountMinor:
            Number.isFinite(val) && val >= 0 ? toMinorUnits(val, currency) : 0,
        };
      });
    }
    if (splitType === "percentage") {
      return activeMembers.map((m) => {
        const pct = Number.parseFloat(percentMap[m.id] || "0");
        return {
          memberId: m.id,
          percentage: Number.isFinite(pct) && pct >= 0 ? pct : 0,
        };
      });
    }
    return activeMembers
      .filter((m) => {
        const w = Number.parseFloat(sharesMap[m.id] || "0");
        return Number.isFinite(w) && w > 0;
      })
      .map((m) => ({
        memberId: m.id,
        shares: Number.parseFloat(sharesMap[m.id] || "1"),
      }));
  }, [
    splitType,
    activeMembers,
    selectedIds,
    exactMajorMap,
    percentMap,
    sharesMap,
    currency,
  ]);

  const splitPreview = useMemo(() => {
    if (amountMinor <= 0 || participantsInput.length === 0) {
      return { valid: false, error: "Enter an amount and select participants", map: new Map<string, number>() };
    }
    try {
      const computed = computeSplits(amountMinor, splitType, participantsInput);
      return {
        valid: true,
        error: null,
        map: new Map(computed.map((c) => [c.memberId, c.shareAmountMinor])),
      };
    } catch (err) {
      return {
        valid: false,
        error: err instanceof Error ? err.message : "Invalid split",
        map: new Map<string, number>(),
      };
    }
  }, [amountMinor, splitType, participantsInput]);

  const exactAllocatedMinor = participantsInput.reduce(
    (s, p) => s + (p.exactAmountMinor ?? 0),
    0
  );
  const exactRemainingMinor = amountMinor - exactAllocatedMinor;
  const totalPct = participantsInput.reduce(
    (s, p) => s + (p.percentage ?? 0),
    0
  );

  const toggleEqualMember = (memberId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(memberId)) next.delete(memberId);
      else next.add(memberId);
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!splitPreview.valid || !paidByMemberId || !title.trim()) return;

    const fxRate = Number.parseFloat(fxRateInput);
    const effectiveFx =
      needsFx && Number.isFinite(fxRate) && fxRate > 0 ? fxRate : 1;

    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        category,
        paid_by_member_id: paidByMemberId,
        amount_minor: amountMinor,
        currency,
        fx_rate_to_base: effectiveFx,
        split_type: splitType,
        expense_date: expenseDate,
        notes: notes.trim() || null,
        day_id: editingExpense?.day_id ?? initialValues?.dayId ?? null,
        place_block_id:
          editingExpense?.place_block_id ??
          initialValues?.placeBlockId ??
          null,
        transit_segment_id:
          editingExpense?.transit_segment_id ??
          initialValues?.transitSegmentId ??
          null,
        participants: participantsInput,
      };

      const endpoint = editingExpense
        ? `/api/trips/${tripId}/expenses/${editingExpense.id}`
        : `/api/trips/${tripId}/expenses`;
      const method = editingExpense ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error ?? "Failed to save expense");
      }

      toast({
        title: editingExpense ? "Expense updated" : "Expense recorded",
        variant: "success",
      });
      onOpenChange(false);
      onSaved?.();
    } catch (err) {
      toast({
        title: "Could not save expense",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={editingExpense ? "Edit Expense" : "Log & Split Expense"}
      description="Record who paid and how the cost is shared across trip companions."
      maxWidthClassName="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Description"
          placeholder="e.g., Shinkansen to Kyoto or Ichiran Ramen"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <Input
              label="Amount"
              type="number"
              step={getCurrencyDecimals(currency) === 0 ? "1" : "0.01"}
              min="0"
              placeholder={getCurrencyDecimals(currency) === 0 ? "4200" : "45.00"}
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              className="font-mono tabular-nums"
              required
            />
          </div>
          <Select
            label="Currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
          >
            {CURRENCY_OPTIONS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </div>

        {needsFx ? (
          <div className="rounded-[12px] border border-[#E8E4DA] bg-[#F7F5EF] p-3 space-y-2">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div className="flex-1 min-w-[160px]">
                <Input
                  label={`FX Rate (1 ${currency} → ${normalizedBase})`}
                  type="number"
                  step="0.000001"
                  min="0.000001"
                  value={fxRateInput}
                  onChange={(e) => setFxRateInput(e.target.value)}
                  className="font-mono tabular-nums bg-[#FFFFFF]"
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleFetchLiveRate}
                loading={fetchingFx}
                iconLeft={<RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} />}
              >
                Fetch live rate
              </Button>
            </div>
            {fxHint ? (
              <p className="text-xs text-[#5C5952] font-mono tabular-nums">
                {fxHint}
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Select
            label="Paid By"
            value={paidByMemberId}
            onChange={(e) => setPaidByMemberId(e.target.value)}
          >
            {activeMembers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.avatar_emoji || "✦"} {m.display_name}
              </option>
            ))}
          </Select>
          <Select
            label="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
          >
            {EXPENSE_CATEGORIES.filter((c) => c !== "settlement").map((c) => (
              <option key={c} value={c}>
                {c.charAt(0).toUpperCase() + c.slice(1)}
              </option>
            ))}
          </Select>
          <Input
            label="Date"
            type="date"
            value={expenseDate}
            onChange={(e) => setExpenseDate(e.target.value)}
            className="font-mono tabular-nums"
          />
        </div>

        {/* Split Mode Tabs */}
        <div className="space-y-3 rounded-[14px] border border-[#E8E4DA] bg-[#FAF9F5] p-3.5">
          <div className="flex flex-wrap gap-1 rounded-[10px] bg-[#EFECE3] p-1">
            {SPLIT_TABS.map((tab) => {
              const active = splitType === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSplitType(tab.id)}
                  className={`flex-1 rounded-[8px] px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? "bg-[#FFFFFF] text-[#1F1E1C] shadow-xs"
                      : "text-[#5C5952] hover:text-[#1F1E1C]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {activeMembers.map((member) => {
              const previewShare = splitPreview.map.get(member.id) ?? 0;

              if (splitType === "equal") {
                const checked = selectedIds.has(member.id);
                return (
                  <label
                    key={member.id}
                    className="flex cursor-pointer items-center justify-between rounded-[10px] border border-[#E8E4DA] bg-[#FFFFFF] px-3 py-2 text-sm transition-colors hover:bg-[#F7F5EF]"
                  >
                    <span className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleEqualMember(member.id)}
                        className="h-4 w-4 rounded border-[#C9C3B5] accent-[#C96442]"
                      />
                      <span>{member.avatar_emoji || "✦"}</span>
                      <span className="font-medium text-[#1F1E1C]">
                        {member.display_name}
                      </span>
                    </span>
                    <span className="font-mono text-xs tabular-nums text-[#5C5952]">
                      {checked && amountMinor > 0
                        ? formatMinorAmount(previewShare, currency)
                        : "—"}
                    </span>
                  </label>
                );
              }

              if (splitType === "exact") {
                return (
                  <div
                    key={member.id}
                    className="flex items-center justify-between gap-3 rounded-[10px] border border-[#E8E4DA] bg-[#FFFFFF] px-3 py-2"
                  >
                    <span className="flex items-center gap-2 text-sm font-medium text-[#1F1E1C]">
                      <span>{member.avatar_emoji || "✦"}</span>
                      <span>{member.display_name}</span>
                    </span>
                    <input
                      type="number"
                      step={getCurrencyDecimals(currency) === 0 ? "1" : "0.01"}
                      min="0"
                      placeholder="0"
                      value={exactMajorMap[member.id] ?? ""}
                      onChange={(e) =>
                        setExactMajorMap((prev) => ({
                          ...prev,
                          [member.id]: e.target.value,
                        }))
                      }
                      className="w-28 rounded-[8px] border border-[#DDD8CC] bg-[#FAF9F5] px-2.5 py-1 text-right font-mono text-xs tabular-nums text-[#1F1E1C] focus:border-[#C96442] focus:outline-none"
                    />
                  </div>
                );
              }

              if (splitType === "percentage") {
                return (
                  <div
                    key={member.id}
                    className="flex items-center justify-between gap-3 rounded-[10px] border border-[#E8E4DA] bg-[#FFFFFF] px-3 py-2"
                  >
                    <span className="flex items-center gap-2 text-sm font-medium text-[#1F1E1C]">
                      <span>{member.avatar_emoji || "✦"}</span>
                      <span>{member.display_name}</span>
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs tabular-nums text-[#8C887E]">
                        {amountMinor > 0 && splitPreview.valid
                          ? formatMinorAmount(previewShare, currency)
                          : ""}
                      </span>
                      <div className="relative">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          max="100"
                          value={percentMap[member.id] ?? ""}
                          onChange={(e) =>
                            setPercentMap((prev) => ({
                              ...prev,
                              [member.id]: e.target.value,
                            }))
                          }
                          className="w-20 rounded-[8px] border border-[#DDD8CC] bg-[#FAF9F5] py-1 pl-2 pr-5 text-right font-mono text-xs tabular-nums text-[#1F1E1C] focus:border-[#C96442] focus:outline-none"
                        />
                        <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs text-[#8C887E]">
                          %
                        </span>
                      </div>
                    </div>
                  </div>
                );
              }

              // shares
              return (
                <div
                  key={member.id}
                  className="flex items-center justify-between gap-3 rounded-[10px] border border-[#E8E4DA] bg-[#FFFFFF] px-3 py-2"
                >
                  <span className="flex items-center gap-2 text-sm font-medium text-[#1F1E1C]">
                    <span>{member.avatar_emoji || "✦"}</span>
                    <span>{member.display_name}</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs tabular-nums text-[#8C887E]">
                      {amountMinor > 0 && splitPreview.valid
                        ? formatMinorAmount(previewShare, currency)
                        : ""}
                    </span>
                    <div className="flex items-center gap-1">
                      {["1", "2"].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() =>
                            setSharesMap((prev) => ({
                              ...prev,
                              [member.id]: preset,
                            }))
                          }
                          className={`rounded-md px-1.5 py-0.5 font-mono text-[11px] ${
                            sharesMap[member.id] === preset
                              ? "bg-[#F9EAE4] text-[#C96442]"
                              : "bg-[#EFECE3] text-[#5C5952]"
                          }`}
                        >
                          {preset}x
                        </button>
                      ))}
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        value={sharesMap[member.id] ?? "1"}
                        onChange={(e) =>
                          setSharesMap((prev) => ({
                            ...prev,
                            [member.id]: e.target.value,
                          }))
                        }
                        className="w-16 rounded-[8px] border border-[#DDD8CC] bg-[#FAF9F5] px-2 py-1 text-right font-mono text-xs tabular-nums text-[#1F1E1C] focus:border-[#C96442] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Live running validation */}
          <div className="flex items-center justify-between border-t border-[#E8E4DA] pt-2.5 text-xs">
            <span className="text-[#5C5952]">
              {splitType === "exact" ? (
                <span className="font-mono tabular-nums">
                  Remaining:{" "}
                  <strong
                    className={
                      exactRemainingMinor === 0
                        ? "text-[#38664D]"
                        : "text-[#C96442]"
                    }
                  >
                    {formatMinorAmount(exactRemainingMinor, currency)}
                  </strong>
                </span>
              ) : splitType === "percentage" ? (
                <span className="font-mono tabular-nums">
                  Remaining:{" "}
                  <strong
                    className={
                      Math.abs(100 - totalPct) <= 0.01
                        ? "text-[#38664D]"
                        : "text-[#C96442]"
                    }
                  >
                    {(100 - totalPct).toFixed(2)}%
                  </strong>
                </span>
              ) : (
                <span>
                  {splitPreview.valid
                    ? `${participantsInput.length} participant${participantsInput.length === 1 ? "" : "s"}`
                    : splitPreview.error}
                </span>
              )}
            </span>

            {amountMinor > 0 ? (
              <span className="font-mono font-medium tabular-nums text-[#1F1E1C]">
                Total: {formatMinorAmount(amountMinor, currency)}
              </span>
            ) : null}
          </div>
        </div>

        <Input
          label="Notes (optional)"
          placeholder="Receipt ref, table split note..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />

        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            loading={submitting}
            disabled={!splitPreview.valid || !title.trim() || !paidByMemberId}
          >
            {editingExpense ? "Save Changes" : "Save Expense"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
