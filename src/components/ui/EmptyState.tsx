import type { ReactNode } from "react";
import { cn } from "./cn";

export interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-[16px] border border-dashed border-[#DDD8CC] bg-[#F7F5EF]/70 px-6 py-12 text-center",
        className
      )}
    >
      {icon ? (
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-[#E8E4DA] bg-[#FFFFFF] text-[#C96442] shadow-[0_1px_2px_rgba(31,30,28,0.04)]">
          {icon}
        </div>
      ) : null}
      <h3 className="font-editorial text-lg font-medium text-[#1F1E1C]">
        {title}
      </h3>
      {description ? (
        <p className="mt-1.5 max-w-md text-sm text-[#5C5952] leading-relaxed">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
