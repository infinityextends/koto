import type {
  ComputedSplit,
  MemberBalance,
  SettlementTransfer,
  SplitParticipantInput,
  SplitType,
  TripExpenseWithSplits,
  TripMember,
} from "@/types/domain";

const ZERO_DECIMAL_CURRENCIES = new Set([
  "BIF",
  "CLP",
  "DJF",
  "GNF",
  "ISK",
  "JPY",
  "KMF",
  "KRW",
  "MGA",
  "PYG",
  "RWF",
  "UGX",
  "VND",
  "VUV",
  "XAF",
  "XOF",
  "XPF",
]);

export function normalizeCurrency(currency: string): string {
  return currency.trim().toUpperCase() || "USD";
}

export function getCurrencyMinorFactor(currency: string): number {
  const code = normalizeCurrency(currency);
  return ZERO_DECIMAL_CURRENCIES.has(code) ? 1 : 100;
}

export function getCurrencyDecimals(currency: string): number {
  return getCurrencyMinorFactor(currency) === 1 ? 0 : 2;
}

export function toMinorUnits(majorAmount: number, currency: string): number {
  if (!Number.isFinite(majorAmount)) {
    throw new Error("Amount must be a finite number");
  }
  const factor = getCurrencyMinorFactor(currency);
  return Math.round(majorAmount * factor);
}

export function fromMinorUnits(minorAmount: number, currency: string): number {
  const factor = getCurrencyMinorFactor(currency);
  return minorAmount / factor;
}

export function formatMinorAmount(
  minorAmount: number,
  currency: string,
  options?: { showSign?: boolean }
): string {
  const code = normalizeCurrency(currency);
  const decimals = getCurrencyDecimals(code);
  const major = fromMinorUnits(minorAmount, code);
  const absMajor = Math.abs(major);

  let formatted: string;
  try {
    formatted = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: code,
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(absMajor);
  } catch {
    formatted = `${code} ${absMajor.toFixed(decimals)}`;
  }

  if (minorAmount < 0) {
    return `-${formatted}`;
  }
  if (options?.showSign && minorAmount > 0) {
    return `+${formatted}`;
  }
  return formatted;
}

function distributeLargestRemainder(
  amountMinor: number,
  items: Array<{ memberId: string; exactQuota: number; shareValue: number | null }>
): ComputedSplit[] {
  const floors = items.map((item) => ({
    memberId: item.memberId,
    floor: Math.floor(item.exactQuota),
    fraction: item.exactQuota - Math.floor(item.exactQuota),
    shareValue: item.shareValue,
  }));

  const allocated = floors.reduce((sum, item) => sum + item.floor, 0);
  let remainder = amountMinor - allocated;

  const rankedIndices = floors
    .map((item, idx) => ({ idx, fraction: item.fraction, memberId: item.memberId }))
    .sort((a, b) => {
      if (Math.abs(b.fraction - a.fraction) > 1e-12) {
        return b.fraction - a.fraction;
      }
      return a.memberId.localeCompare(b.memberId);
    });

  const extra = new Array<number>(floors.length).fill(0);
  for (let i = 0; i < rankedIndices.length && remainder > 0; i++) {
    extra[rankedIndices[i].idx] = 1;
    remainder -= 1;
  }

  return floors.map((item, idx) => ({
    memberId: item.memberId,
    shareAmountMinor: item.floor + extra[idx],
    shareValue: item.shareValue,
  }));
}

export function computeSplits(
  amountMinor: number,
  splitType: SplitType,
  participants: SplitParticipantInput[]
): ComputedSplit[] {
  if (!Number.isInteger(amountMinor) || amountMinor < 0) {
    throw new Error("amountMinor must be a non-negative integer");
  }
  if (participants.length === 0) {
    throw new Error("At least one participant is required");
  }

  const seen = new Set<string>();
  for (const p of participants) {
    if (seen.has(p.memberId)) {
      throw new Error(`Duplicate participant memberId: ${p.memberId}`);
    }
    seen.add(p.memberId);
  }

  if (splitType === "equal") {
    const count = participants.length;
    const base = Math.floor(amountMinor / count);
    const remainder = amountMinor % count;

    const sortedIds = participants
      .map((p) => p.memberId)
      .sort((a, b) => a.localeCompare(b));
    const bonusSet = new Set(sortedIds.slice(0, remainder));

    return participants.map((p) => ({
      memberId: p.memberId,
      shareAmountMinor: base + (bonusSet.has(p.memberId) ? 1 : 0),
      shareValue: null,
    }));
  }

  if (splitType === "exact") {
    let total = 0;
    const result: ComputedSplit[] = participants.map((p) => {
      const exact = p.exactAmountMinor ?? 0;
      if (!Number.isInteger(exact) || exact < 0) {
        throw new Error(`Invalid exact amount for member ${p.memberId}`);
      }
      total += exact;
      return {
        memberId: p.memberId,
        shareAmountMinor: exact,
        shareValue: exact,
      };
    });

    if (total !== amountMinor) {
      throw new Error(
        `Exact split sum (${total}) does not equal expense amount (${amountMinor})`
      );
    }
    return result;
  }

  if (splitType === "percentage") {
    let totalPct = 0;
    const quotas = participants.map((p) => {
      const pct = p.percentage ?? 0;
      if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
        throw new Error(`Invalid percentage for member ${p.memberId}`);
      }
      totalPct += pct;
      return {
        memberId: p.memberId,
        exactQuota: (amountMinor * pct) / 100,
        shareValue: pct,
      };
    });

    if (Math.abs(totalPct - 100) > 0.01) {
      throw new Error(
        `Percentages must sum to 100% (got ${totalPct.toFixed(2)}%)`
      );
    }

    return distributeLargestRemainder(amountMinor, quotas);
  }

  // splitType === "shares"
  let totalWeight = 0;
  for (const p of participants) {
    const weight = p.shares ?? 1;
    if (!Number.isFinite(weight) || weight <= 0) {
      throw new Error(`Share weight must be positive for member ${p.memberId}`);
    }
    totalWeight += weight;
  }

  const quotas = participants.map((p) => {
    const weight = p.shares ?? 1;
    return {
      memberId: p.memberId,
      exactQuota: (amountMinor * weight) / totalWeight,
      shareValue: weight,
    };
  });

  return distributeLargestRemainder(amountMinor, quotas);
}

export interface ComputeBalancesOptions {
  mode: "per_currency" | "base_currency";
  baseCurrency: string;
}

export function computeMemberBalances(
  members: Pick<TripMember, "id">[],
  expenses: TripExpenseWithSplits[],
  options: ComputeBalancesOptions
): MemberBalance[] {
  const baseCurrency = normalizeCurrency(options.baseCurrency);

  if (options.mode === "base_currency") {
    const baseFactor = getCurrencyMinorFactor(baseCurrency);
    const map = new Map<string, MemberBalance>();

    for (const m of members) {
      map.set(m.id, {
        memberId: m.id,
        currency: baseCurrency,
        totalPaidMinor: 0,
        totalOwedMinor: 0,
        netBalanceMinor: 0,
      });
    }

    const ensureEntry = (memberId: string): MemberBalance => {
      let entry = map.get(memberId);
      if (!entry) {
        entry = {
          memberId,
          currency: baseCurrency,
          totalPaidMinor: 0,
          totalOwedMinor: 0,
          netBalanceMinor: 0,
        };
        map.set(memberId, entry);
      }
      return entry;
    };

    for (const expense of expenses) {
      const expCurrency = normalizeCurrency(expense.currency);
      const isSameCurrency = expCurrency === baseCurrency;
      const expFactor = getCurrencyMinorFactor(expCurrency);
      const fx = expense.fx_rate_to_base > 0 ? expense.fx_rate_to_base : 1;

      const convertedTotal = isSameCurrency
        ? expense.amount_minor
        : Math.round((expense.amount_minor / expFactor) * fx * baseFactor);

      const payer = ensureEntry(expense.paid_by_member_id);
      payer.totalPaidMinor += convertedTotal;

      if (expense.splits.length > 0) {
        const convertedSplits = expense.splits.map((s) => ({
          memberId: s.member_id,
          amount: isSameCurrency
            ? s.share_amount_minor
            : Math.round((s.share_amount_minor / expFactor) * fx * baseFactor),
        }));

        const splitSum = convertedSplits.reduce((acc, s) => acc + s.amount, 0);
        const diff = convertedTotal - splitSum;
        if (diff !== 0) {
          // Adjust the largest split (tie-break by memberId) to preserve exact zero-sum
          let targetIdx = 0;
          for (let i = 1; i < convertedSplits.length; i++) {
            if (convertedSplits[i].amount > convertedSplits[targetIdx].amount) {
              targetIdx = i;
            }
          }
          convertedSplits[targetIdx].amount += diff;
        }

        for (const s of convertedSplits) {
          const debtor = ensureEntry(s.memberId);
          debtor.totalOwedMinor += s.amount;
        }
      }
    }

    for (const entry of map.values()) {
      entry.netBalanceMinor = entry.totalPaidMinor - entry.totalOwedMinor;
    }

    return Array.from(map.values());
  }

  // mode === "per_currency"
  const currencies = new Set<string>();
  for (const exp of expenses) {
    currencies.add(normalizeCurrency(exp.currency));
  }

  const results: MemberBalance[] = [];

  for (const currency of Array.from(currencies).sort()) {
    const map = new Map<string, MemberBalance>();
    for (const m of members) {
      map.set(m.id, {
        memberId: m.id,
        currency,
        totalPaidMinor: 0,
        totalOwedMinor: 0,
        netBalanceMinor: 0,
      });
    }

    const ensureEntry = (memberId: string): MemberBalance => {
      let entry = map.get(memberId);
      if (!entry) {
        entry = {
          memberId,
          currency,
          totalPaidMinor: 0,
          totalOwedMinor: 0,
          netBalanceMinor: 0,
        };
        map.set(memberId, entry);
      }
      return entry;
    };

    for (const exp of expenses) {
      if (normalizeCurrency(exp.currency) !== currency) continue;
      const payer = ensureEntry(exp.paid_by_member_id);
      payer.totalPaidMinor += exp.amount_minor;

      for (const s of exp.splits) {
        const debtor = ensureEntry(s.member_id);
        debtor.totalOwedMinor += s.share_amount_minor;
      }
    }

    for (const entry of map.values()) {
      entry.netBalanceMinor = entry.totalPaidMinor - entry.totalOwedMinor;
      results.push(entry);
    }
  }

  return results;
}

export function simplifyDebts(
  balances: MemberBalance[]
): SettlementTransfer[] {
  const byCurrency = new Map<string, MemberBalance[]>();

  for (const b of balances) {
    const currency = normalizeCurrency(b.currency);
    const list = byCurrency.get(currency) ?? [];
    list.push(b);
    byCurrency.set(currency, list);
  }

  const transfers: SettlementTransfer[] = [];

  for (const [currency, group] of Array.from(byCurrency.entries()).sort((a, b) =>
    a[0].localeCompare(b[0])
  )) {
    const creditors = group
      .filter((b) => b.netBalanceMinor > 0)
      .map((b) => ({ memberId: b.memberId, remaining: b.netBalanceMinor }))
      .sort((a, b) => {
        if (b.remaining !== a.remaining) return b.remaining - a.remaining;
        return a.memberId.localeCompare(b.memberId);
      });

    const debtors = group
      .filter((b) => b.netBalanceMinor < 0)
      .map((b) => ({ memberId: b.memberId, remaining: -b.netBalanceMinor }))
      .sort((a, b) => {
        if (b.remaining !== a.remaining) return b.remaining - a.remaining;
        return a.memberId.localeCompare(b.memberId);
      });

    let cIdx = 0;
    let dIdx = 0;

    while (cIdx < creditors.length && dIdx < debtors.length) {
      const creditor = creditors[cIdx];
      const debtor = debtors[dIdx];
      const amount = Math.min(creditor.remaining, debtor.remaining);

      if (amount > 0 && debtor.memberId !== creditor.memberId) {
        transfers.push({
          fromMemberId: debtor.memberId,
          toMemberId: creditor.memberId,
          amountMinor: amount,
          currency,
        });
      }

      creditor.remaining -= amount;
      debtor.remaining -= amount;

      if (creditor.remaining === 0) cIdx += 1;
      if (debtor.remaining === 0) dIdx += 1;
    }
  }

  return transfers;
}
