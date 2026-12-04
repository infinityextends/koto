import type { UiCardProps } from "@/types/contracts";
import { cn } from "./cn";

export function Card({
  children,
  className,
  subtle = false,
  interactive = false,
}: UiCardProps) {
  return (
    <div
      className={cn(
        "rounded-[16px] border transition-all duration-150",
        subtle
          ? "bg-[#F7F5EF] border-[#E8E4DA]"
          : "bg-[#FFFFFF] border-[#E8E4DA] shadow-[0_1px_2px_rgba(31,30,28,0.04),0_4px_12px_rgba(31,30,28,0.03)]",
        interactive &&
          "hover:border-[#C9C3B5] hover:shadow-[0_2px_6px_rgba(31,30,28,0.06),0_8px_20px_rgba(31,30,28,0.04)]",
        className
      )}
    >
      {children}
    </div>
  );
}
