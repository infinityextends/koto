"use client";

import { forwardRef, useId, type SelectHTMLAttributes } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "./cn";

export interface UiSelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Select = forwardRef<HTMLSelectElement, UiSelectProps>(
  ({ label, error, hint, id, className, children, ...props }, ref) => {
    const generatedId = useId();
    const selectId = id ?? generatedId;

    return (
      <div className="w-full space-y-1.5">
        {label ? (
          <label
            htmlFor={selectId}
            className="block text-xs font-medium text-[#5C5952] tracking-[0.01em]"
          >
            {label}
          </label>
        ) : null}
        <div className="relative">
          <select
            ref={ref}
            id={selectId}
            className={cn(
              "w-full h-9 appearance-none rounded-[10px] border bg-[#FFFFFF] pl-3 pr-8 text-sm text-[#1F1E1C]",
              "transition-colors duration-150 cursor-pointer",
              "focus:outline-none focus:ring-2 focus:ring-[#F9EAE4] focus:border-[#C96442]",
              error
                ? "border-[#C94A38] focus:border-[#C94A38] focus:ring-[#FDF0ED]"
                : "border-[#DDD8CC] hover:border-[#C9C3B5]",
              "disabled:bg-[#F7F5EF] disabled:text-[#8C887E] disabled:cursor-not-allowed",
              className
            )}
            aria-invalid={Boolean(error)}
            {...props}
          >
            {children}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C887E]"
            strokeWidth={1.5}
          />
        </div>
        {error ? (
          <p className="text-xs text-[#A63A26]">{error}</p>
        ) : hint ? (
          <p className="text-xs text-[#8C887E]">{hint}</p>
        ) : null}
      </div>
    );
  }
);

Select.displayName = "Select";
