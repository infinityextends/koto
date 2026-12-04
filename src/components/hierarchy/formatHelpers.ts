import type { BudgetCurrencyTotal } from "@/types/domain";

export function formatDateRange(
  startDate?: string | null,
  endDate?: string | null
): string | null {
  if (!startDate && !endDate) return null;

  const fmt = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

  if (startDate && endDate) {
    const start = new Date(startDate);
    const end = new Date(endDate);
    if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime())) {
      return `${fmt.format(start)} – ${fmt.format(end)}`;
    }
  }

  const single = new Date(startDate ?? endDate ?? "");
  if (!Number.isNaN(single.getTime())) {
    return fmt.format(single);
  }
  return null;
}

export function formatCurrencyAmount(
  amount: number,
  currency: string
): string {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency.toUpperCase(),
      maximumFractionDigits: currency.toUpperCase() === "JPY" ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currency.toUpperCase()} ${amount.toLocaleString()}`;
  }
}

export function formatBudgetList(
  totals?: BudgetCurrencyTotal[]
): string | null {
  if (!totals || totals.length === 0) return null;
  const nonZero = totals.filter((item) => item.amount > 0);
  if (nonZero.length === 0) return null;
  return nonZero
    .map((item) => formatCurrencyAmount(item.amount, item.currency))
    .join(" · ");
}

export function formatDistanceKm(meters: number): string | null {
  if (!meters || meters <= 0) return null;
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}
