"use client";

import { forwardRef, useId } from "react";
import type { UiInputProps } from "@/types/contracts";
import { cn } from "./cn";

export const Input = forwardRef<HTMLInputElement, UiInputProps>(
  ({ label, error, hint, id, className, ...props }, ref) => {
    const generatedId = useId();
    const inputId = id ?? generatedId;

    return (
      <div className="w-full space-y-1.5">
        {label ? (
          <label
            htmlFor={inputId}
            className="block text-xs font-medium text-[#5C5952] tracking-[0.01em]"
          >
            {label}
          </label>
        ) : null}
        <input
          ref={ref}
          id={inputId}
          className={cn(
            "w-full h-9 rounded-[10px] border bg-[#FFFFFF] px-3 text-sm text-[#1F1E1C] placeholder:text-[#8C887E]",
            "transition-colors duration-150",
            "focus:outline-none focus:ring-2 focus:ring-[#F9EAE4] focus:border-[#C96442]",
            error
              ? "border-[#C94A38] focus:border-[#C94A38] focus:ring-[#FDF0ED]"
              : "border-[#DDD8CC] hover:border-[#C9C3B5]",
            "disabled:bg-[#F7F5EF] disabled:text-[#8C887E] disabled:cursor-not-allowed",
            className
          )}
          aria-invalid={Boolean(error)}
          {...props}
        />
        {error ? (
          <p className="text-xs text-[#A63A26]">{error}</p>
        ) : hint ? (
          <p className="text-xs text-[#8C887E]">{hint}</p>
        ) : null}
      </div>
    );
  }
);

Input.displayName = "Input";
