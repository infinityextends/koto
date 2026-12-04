import { cn } from "./cn";

export interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-pulse rounded-[10px] bg-[#EFECE3] border border-[#E8E4DA]/60",
        className
      )}
    />
  );
}
