import type {
  BudgetCurrencyTotal,
  BudgetSummary,
  DayWithTimeline,
  TripWithTree,
} from "@/types/domain";

function addAmount(
  bucket: Map<string, number>,
  currency: string,
  amount: number | null | undefined
): void {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return;
  }
  const code = currency.trim().toUpperCase() || "USD";
  bucket.set(code, (bucket.get(code) ?? 0) + amount);
}

function mergeBuckets(
  target: Map<string, number>,
  source: Map<string, number>
): void {
  for (const [currency, amount] of source.entries()) {
    target.set(currency, (target.get(currency) ?? 0) + amount);
  }
}

function bucketToSortedTotals(
  bucket: Map<string, number>,
  preferredCurrency?: string
): BudgetCurrencyTotal[] {
  const preferred = preferredCurrency?.trim().toUpperCase();
  return Array.from(bucket.entries())
    .map(([currency, amount]) => ({
      currency,
      amount: Math.round(amount * 100) / 100,
    }))
    .filter((entry) => entry.amount > 0)
    .sort((a, b) => {
      if (preferred && a.currency === preferred && b.currency !== preferred) {
        return -1;
      }
      if (preferred && b.currency === preferred && a.currency !== preferred) {
        return 1;
      }
      return a.currency.localeCompare(b.currency);
    });
}

function computeDayBuckets(
  day: DayWithTimeline,
  defaultCurrency: string
): {
  blocksBucket: Map<string, number>;
  transitBucket: Map<string, number>;
  combinedBucket: Map<string, number>;
} {
  const blocksBucket = new Map<string, number>();
  const transitBucket = new Map<string, number>();
  const combinedBucket = new Map<string, number>();

  for (const item of day.items) {
    const currency = item.block.cost_currency || defaultCurrency;
    addAmount(blocksBucket, currency, item.block.cost_amount);
  }

  for (const seg of day.transit_segments) {
    const currency = seg.cost_currency || defaultCurrency;
    addAmount(transitBucket, currency, seg.cost_amount);
  }

  mergeBuckets(combinedBucket, blocksBucket);
  mergeBuckets(combinedBucket, transitBucket);

  return { blocksBucket, transitBucket, combinedBucket };
}

/**
 * Computes multi-currency budget rollup (Day -> City -> Trip),
 * summing both place block costs and transit segment fares.
 */
export function computeTripBudget(trip: TripWithTree): BudgetSummary {
  const defaultCurrency = trip.default_currency || "USD";
  const tripBlocksBucket = new Map<string, number>();
  const tripTransitBucket = new Map<string, number>();
  const tripTotalBucket = new Map<string, number>();

  const by_destination: Record<string, BudgetCurrencyTotal[]> = {};
  const by_day: Record<string, BudgetCurrencyTotal[]> = {};

  for (const dest of trip.destinations) {
    const destBucket = new Map<string, number>();

    for (const day of dest.days) {
      const { blocksBucket, transitBucket, combinedBucket } = computeDayBuckets(
        day,
        defaultCurrency
      );

      by_day[day.id] = bucketToSortedTotals(combinedBucket, defaultCurrency);
      mergeBuckets(destBucket, combinedBucket);
      mergeBuckets(tripBlocksBucket, blocksBucket);
      mergeBuckets(tripTransitBucket, transitBucket);
    }

    by_destination[dest.id] = bucketToSortedTotals(destBucket, defaultCurrency);
    mergeBuckets(tripTotalBucket, destBucket);
  }

  return {
    by_currency: bucketToSortedTotals(tripTotalBucket, defaultCurrency),
    blocks_total_by_currency: bucketToSortedTotals(
      tripBlocksBucket,
      defaultCurrency
    ),
    transit_total_by_currency: bucketToSortedTotals(
      tripTransitBucket,
      defaultCurrency
    ),
    by_destination,
    by_day,
  };
}

/**
 * Formats a currency amount cleanly with Intl.NumberFormat.
 */
export function formatCurrency(amount: number, currency: string): string {
  const code = currency.trim().toUpperCase() || "USD";
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: code,
      maximumFractionDigits: code === "JPY" || code === "KRW" ? 0 : 2,
    }).format(amount);
  } catch {
    return `${code} ${amount.toLocaleString("en-US")}`;
  }
}
