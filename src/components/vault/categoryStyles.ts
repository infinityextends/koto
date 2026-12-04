import type { BookingStatus, PlaceCategory } from "@/types/domain";

export const CATEGORY_META: Record<
  PlaceCategory,
  { label: string; bg: string; text: string; dot: string }
> = {
  food: {
    label: "Food",
    bg: "bg-[#FDF0E6]",
    text: "text-[#A34E24]",
    dot: "#A34E24",
  },
  cafe: {
    label: "Café",
    bg: "bg-[#F6EFE6]",
    text: "text-[#7A5230]",
    dot: "#7A5230",
  },
  sightseeing: {
    label: "Sightseeing",
    bg: "bg-[#EBF2EE]",
    text: "text-[#38664D]",
    dot: "#38664D",
  },
  stay: {
    label: "Stay",
    bg: "bg-[#EEF0F7]",
    text: "text-[#435585]",
    dot: "#435585",
  },
  transit: {
    label: "Transit",
    bg: "bg-[#EDF3F5]",
    text: "text-[#3B6073]",
    dot: "#3B6073",
  },
  shopping: {
    label: "Shopping",
    bg: "bg-[#F8EEF3]",
    text: "text-[#8C4468]",
    dot: "#8C4468",
  },
  nature: {
    label: "Nature",
    bg: "bg-[#EBF4EC]",
    text: "text-[#2F663A]",
    dot: "#2F663A",
  },
  nightlife: {
    label: "Nightlife",
    bg: "bg-[#F1EDF7]",
    text: "text-[#5A4580]",
    dot: "#5A4580",
  },
  activity: {
    label: "Activity",
    bg: "bg-[#FDF5E6]",
    text: "text-[#94621D]",
    dot: "#94621D",
  },
  other: {
    label: "Place",
    bg: "bg-[#F7F5EF]",
    text: "text-[#5C5952]",
    dot: "#5C5952",
  },
};

export const BOOKING_META: Record<
  BookingStatus,
  { label: string; bg: string; text: string; border: string }
> = {
  none: {
    label: "No booking needed",
    bg: "bg-[#F7F5EF]",
    text: "text-[#8C887E]",
    border: "border-[#E8E4DA]",
  },
  to_book: {
    label: "To book",
    bg: "bg-[#FDF5E6]",
    text: "text-[#94621D]",
    border: "border-[#EAD7B7]",
  },
  booked: {
    label: "Booked",
    bg: "bg-[#EBF2EE]",
    text: "text-[#38664D]",
    border: "border-[#C7DDD0]",
  },
  paid: {
    label: "Paid",
    bg: "bg-[#EEF0F7]",
    text: "text-[#435585]",
    border: "border-[#CDD4E8]",
  },
};

export function formatCurrency(amount: number, currency: string): string {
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

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}
