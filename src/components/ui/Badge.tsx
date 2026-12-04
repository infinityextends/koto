import type { UiBadgeProps } from "@/types/contracts";
import type { PlaceCategory } from "@/types/domain";
import { cn } from "./cn";

const CATEGORY_STYLE: Record<PlaceCategory, string> = {
  food: "bg-[#FDF0E6] text-[#A34E24] border-[#F3D9C4]",
  cafe: "bg-[#F6EFE6] text-[#7A5230] border-[#E8D8C6]",
  sightseeing: "bg-[#EBF2EE] text-[#38664D] border-[#CEE0D5]",
  stay: "bg-[#EEF0F7] text-[#435585] border-[#D3D9EB]",
  transit: "bg-[#EDF3F5] text-[#3B6073] border-[#CFE0E6]",
  shopping: "bg-[#F8EEF3] text-[#8C4468] border-[#EAD0DE]",
  nature: "bg-[#EBF4EC] text-[#2F663A] border-[#CCE2CE]",
  nightlife: "bg-[#F1EDF7] text-[#5A4580] border-[#DDD4EB]",
  activity: "bg-[#FDF5E6] text-[#94621D] border-[#F2DFB8]",
  other: "bg-[#F7F5EF] text-[#5C5952] border-[#E8E4DA]",
};

const VARIANT_STYLE: Record<NonNullable<UiBadgeProps["variant"]>, string> = {
  default: "bg-[#F7F5EF] text-[#5C5952] border-[#E8E4DA]",
  accent: "bg-[#F9EAE4] text-[#B55434] border-[#F0CFC2]",
  subtle: "bg-[#EFECE3] text-[#5C5952] border-transparent",
  outline: "bg-transparent text-[#5C5952] border-[#DDD8CC]",
};

export function Badge({
  children,
  category,
  variant = "default",
  className,
}: UiBadgeProps) {
  const paletteClass = category
    ? CATEGORY_STYLE[category] ?? CATEGORY_STYLE.other
    : VARIANT_STYLE[variant];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium leading-4 tracking-[0.01em]",
        paletteClass,
        className
      )}
    >
      {children}
    </span>
  );
}
