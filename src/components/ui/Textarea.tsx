"use client";

import { forwardRef, useId, type TextareaHTMLAttributes } from "react";
import { cn } from "./cn";

export interface UiTextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, UiTextareaProps>(
  ({ label, error, hint, id, className, rows = 3, ...props }, ref) => {
    const generatedId = useId();
    const textareaId = id ?? generatedId;

    return (
      <div className="w-full space-y-1.5">
        {label ? (
          <label
            htmlFor={textareaId}
            className="block text-xs font-medium text-[#5C5952] tracking-[0.01em]"
          >
            {label}
          </label>
        ) : null}
        <textarea
          ref={ref}
          id={textareaId}
          rows={rows}
          className={cn(
            "w-full rounded-[10px] border bg-[#FFFFFF] px-3 py-2 text-sm text-[#1F1E1C] placeholder:text-[#8C887E]",
            "transition-colors duration-150 resize-y",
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

Textarea.displayName = "Textarea";
