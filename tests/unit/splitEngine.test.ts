import { describe, expect, it } from "vitest";
import {
  computeMemberBalances,
  computeSplits,
  formatMinorAmount,
  getCurrencyMinorFactor,
  simplifyDebts,
  toMinorUnits,
} from "@/lib/domain/splitEngine";
import type { TripExpenseWithSplits, TripMember } from "@/types/domain";

function makeMember(id: string, name: string): TripMember {
  return {
    id,
    trip_id: "trip-1",
    user_id: null,
    display_name: name,
    email: null,
    payment_handle: null,
    avatar_color: "#F9EAE4",
    avatar_emoji: "✦",
    is_active: true,
    created_at: "2026-01-01T00:00:00Z",
  };
}

function makeExpense(params: {
  id: string;
  paidBy: string;
  amountMinor: number;
  currency?: string;
  fxRate?: number;
  isSettlement?: boolean;
  splits: Array<{ memberId: string; amountMinor: number }>;
}): TripExpenseWithSplits {
  return {
    id: params.id,
    trip_id: "trip-1",
    day_id: null,
    place_block_id: null,
    transit_segment_id: null,
    title: `Expense ${params.id}`,
    category: params.isSettlement ? "settlement" : "food",
    paid_by_member_id: params.paidBy,
    amount_minor: params.amountMinor,
    currency: params.currency ?? "JPY",
    fx_rate_to_base: params.fxRate ?? 1,
    split_type: "equal",
    expense_date: "2026-04-01",
    notes: null,
    is_settlement: params.isSettlement ?? false,
    receipt_photo_id: null,
    created_by: null,
    created_at: "2026-04-01T12:00:00Z",
    updated_at: "2026-04-01T12:00:00Z",
    splits: params.splits.map((s, idx) => ({
      id: `${params.id}-split-${idx}`,
      trip_id: "trip-1",
      expense_id: params.id,
      member_id: s.memberId,
      share_amount_minor: s.amountMinor,
      share_value: null,
    })),
  };
}

describe("splitEngine currency helpers", () => {
  it("handles zero-decimal JPY vs two-decimal INR", () => {
    expect(getCurrencyMinorFactor("JPY")).toBe(1);
    expect(getCurrencyMinorFactor("KRW")).toBe(1);
    expect(getCurrencyMinorFactor("VND")).toBe(1);
    expect(getCurrencyMinorFactor("INR")).toBe(100);
    expect(getCurrencyMinorFactor("USD")).toBe(100);

    expect(toMinorUnits(4200, "JPY")).toBe(4200);
    expect(toMinorUnits(125.5, "INR")).toBe(12550);

    expect(formatMinorAmount(4200, "JPY")).toBe("¥4,200");
    expect(formatMinorAmount(12550, "INR")).toBe("₹125.50");
    expect(formatMinorAmount(-500, "USD")).toBe("-$5.00");
    expect(formatMinorAmount(500, "USD", { showSign: true })).toBe("+$5.00");
  });
});

describe("computeSplits", () => {
  it("distributes equal split remainder deterministically sorted by memberId", () => {
    const result = computeSplits(100, "equal", [
      { memberId: "m-c" },
      { memberId: "m-a" },
      { memberId: "m-b" },
    ]);

    const byId = Object.fromEntries(
      result.map((r) => [r.memberId, r.shareAmountMinor])
    );
    expect(byId["m-a"]).toBe(34);
    expect(byId["m-b"]).toBe(33);
    expect(byId["m-c"]).toBe(33);
    expect(result.reduce((s, r) => s + r.shareAmountMinor, 0)).toBe(100);
  });

  it("validates exact splits", () => {
    const ok = computeSplits(1000, "exact", [
      { memberId: "m-a", exactAmountMinor: 700 },
      { memberId: "m-b", exactAmountMinor: 300 },
    ]);
    expect(ok.map((r) => r.shareAmountMinor)).toEqual([700, 300]);

    expect(() =>
      computeSplits(1000, "exact", [
        { memberId: "m-a", exactAmountMinor: 600 },
        { memberId: "m-b", exactAmountMinor: 300 },
      ])
    ).toThrow(/does not equal/);
  });

  it("computes percentage splits with largest-remainder rounding", () => {
    const result = computeSplits(100, "percentage", [
      { memberId: "m-a", percentage: 33.33 },
      { memberId: "m-b", percentage: 33.33 },
      { memberId: "m-c", percentage: 33.34 },
    ]);

    expect(result.reduce((s, r) => s + r.shareAmountMinor, 0)).toBe(100);
    expect(result.find((r) => r.memberId === "m-c")?.shareAmountMinor).toBe(34);

    expect(() =>
      computeSplits(100, "percentage", [
        { memberId: "m-a", percentage: 50 },
        { memberId: "m-b", percentage: 40 },
      ])
    ).toThrow(/100%/);
  });

  it("computes proportional share splits with largest-remainder rounding", () => {
    const result = computeSplits(1000, "shares", [
      { memberId: "m-a", shares: 2 },
      { memberId: "m-b", shares: 1 },
      { memberId: "m-c", shares: 1 },
    ]);

    expect(result.map((r) => r.shareAmountMinor)).toEqual([500, 250, 250]);

    const odd = computeSplits(100, "shares", [
      { memberId: "m-a", shares: 1 },
      { memberId: "m-b", shares: 1 },
      { memberId: "m-c", shares: 1 },
    ]);
    expect(odd.reduce((s, r) => s + r.shareAmountMinor, 0)).toBe(100);
    expect(odd.map((r) => r.shareAmountMinor)).toEqual([34, 33, 33]);
  });
});

describe("computeMemberBalances & simplifyDebts", () => {
  const members = [
    makeMember("A", "Aarav"),
    makeMember("B", "Bella"),
    makeMember("C", "Carlos"),
    makeMember("D", "Dia"),
  ];

  it("reduces a 4-person cycle A->B->C->D->A to 0 transfers", () => {
    const expenses: TripExpenseWithSplits[] = [
      // B paid 1000 for A
      makeExpense({
        id: "e1",
        paidBy: "B",
        amountMinor: 1000,
        splits: [{ memberId: "A", amountMinor: 1000 }],
      }),
      // C paid 1000 for B
      makeExpense({
        id: "e2",
        paidBy: "C",
        amountMinor: 1000,
        splits: [{ memberId: "B", amountMinor: 1000 }],
      }),
      // D paid 1000 for C
      makeExpense({
        id: "e3",
        paidBy: "D",
        amountMinor: 1000,
        splits: [{ memberId: "C", amountMinor: 1000 }],
      }),
      // A paid 1000 for D
      makeExpense({
        id: "e4",
        paidBy: "A",
        amountMinor: 1000,
        splits: [{ memberId: "D", amountMinor: 1000 }],
      }),
    ];

    const balances = computeMemberBalances(members, expenses, {
      mode: "per_currency",
      baseCurrency: "JPY",
    });

    for (const b of balances) {
      expect(b.netBalanceMinor).toBe(0);
    }

    const transfers = simplifyDebts(balances);
    expect(transfers).toHaveLength(0);
  });

  it("simplifies a messy 4-person graph to <= 3 transfers and preserves net balances", () => {
    const expenses: TripExpenseWithSplits[] = [
      makeExpense({
        id: "e1",
        paidBy: "A",
        amountMinor: 4000,
        splits: [
          { memberId: "A", amountMinor: 1000 },
          { memberId: "B", amountMinor: 1000 },
          { memberId: "C", amountMinor: 1000 },
          { memberId: "D", amountMinor: 1000 },
        ],
      }),
      makeExpense({
        id: "e2",
        paidBy: "B",
        amountMinor: 1500,
        splits: [
          { memberId: "B", amountMinor: 500 },
          { memberId: "C", amountMinor: 500 },
          { memberId: "D", amountMinor: 500 },
        ],
      }),
      makeExpense({
        id: "e3",
        paidBy: "C",
        amountMinor: 600,
        splits: [
          { memberId: "A", amountMinor: 300 },
          { memberId: "D", amountMinor: 300 },
        ],
      }),
    ];

    const balances = computeMemberBalances(members, expenses, {
      mode: "per_currency",
      baseCurrency: "JPY",
    });

    const transfers = simplifyDebts(balances);
    expect(transfers.length).toBeLessThanOrEqual(3);
    expect(transfers.length).toBeGreaterThan(0);

    for (const t of transfers) {
      expect(t.amountMinor).toBeGreaterThan(0);
      expect(t.fromMemberId).not.toBe(t.toMemberId);
    }

    // Verify transfers settle every member's net balance to 0
    const settled = new Map(balances.map((b) => [b.memberId, b.netBalanceMinor]));
    for (const t of transfers) {
      settled.set(t.fromMemberId, (settled.get(t.fromMemberId) ?? 0) + t.amountMinor);
      settled.set(t.toMemberId, (settled.get(t.toMemberId) ?? 0) - t.amountMinor);
    }
    for (const val of settled.values()) {
      expect(val).toBe(0);
    }
  });

  it("zeroes balance when an is_settlement transaction is recorded", () => {
    const expenses: TripExpenseWithSplits[] = [
      makeExpense({
        id: "e1",
        paidBy: "A",
        amountMinor: 2000,
        splits: [
          { memberId: "A", amountMinor: 1000 },
          { memberId: "B", amountMinor: 1000 },
        ],
      }),
      makeExpense({
        id: "s1",
        paidBy: "B",
        amountMinor: 1000,
        isSettlement: true,
        splits: [{ memberId: "A", amountMinor: 1000 }],
      }),
    ];

    const balances = computeMemberBalances(members.slice(0, 2), expenses, {
      mode: "per_currency",
      baseCurrency: "JPY",
    });

    expect(balances.find((b) => b.memberId === "A")?.netBalanceMinor).toBe(0);
    expect(balances.find((b) => b.memberId === "B")?.netBalanceMinor).toBe(0);
    expect(simplifyDebts(balances)).toHaveLength(0);
  });

  it("supports multi-currency per_currency and unified base_currency modes", () => {
    const expenses: TripExpenseWithSplits[] = [
      makeExpense({
        id: "e1",
        paidBy: "A",
        amountMinor: 1000,
        currency: "JPY",
        fxRate: 0.55, // 1 JPY = 0.55 INR -> 550 INR = 55000 paise
        splits: [
          { memberId: "A", amountMinor: 500 },
          { memberId: "B", amountMinor: 500 },
        ],
      }),
      makeExpense({
        id: "e2",
        paidBy: "B",
        amountMinor: 10000, // 100.00 INR
        currency: "INR",
        fxRate: 1,
        splits: [
          { memberId: "A", amountMinor: 5000 },
          { memberId: "B", amountMinor: 5000 },
        ],
      }),
    ];

    const perCurrency = computeMemberBalances(members.slice(0, 2), expenses, {
      mode: "per_currency",
      baseCurrency: "INR",
    });
    expect(perCurrency).toHaveLength(4); // 2 members x 2 currencies
    expect(
      perCurrency.find((b) => b.memberId === "A" && b.currency === "JPY")
        ?.netBalanceMinor
    ).toBe(500);
    expect(
      perCurrency.find((b) => b.memberId === "B" && b.currency === "INR")
        ?.netBalanceMinor
    ).toBe(5000);

    const unified = computeMemberBalances(members.slice(0, 2), expenses, {
      mode: "base_currency",
      baseCurrency: "INR",
    });
    expect(unified).toHaveLength(2);
    // A paid 55000 paise, owes 27500 + 5000 = 32500 -> net +22500
    expect(unified.find((b) => b.memberId === "A")?.netBalanceMinor).toBe(22500);
    expect(unified.find((b) => b.memberId === "B")?.netBalanceMinor).toBe(-22500);
  });
});
