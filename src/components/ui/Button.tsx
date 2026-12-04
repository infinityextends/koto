"use client";

import { forwardRef } from "react";
import { Loader2 } from "lucide-react";
import type { UiButtonProps } from "@/types/contracts";
import { cn } from "./cn";

const VARIANT_CLASSES: Record<NonNullable<UiButtonProps["variant"]>, string> = {
  primary:
    "bg-[#C96442] text-[#FFFFFF] hover:bg-[#B55434] active:bg-[#A44A2C] shadow-[0_1px_2px_rgba(31,30,28,0.08)] border border-transparent",
  secondary:
    "bg-[#FFFFFF] text-[#1F1E1C] border border-[#DDD8CC] hover:bg-[#EFECE3] hover:border-[#C9C3B5] shadow-[0_1px_2px_rgba(31,30,28,0.03)]",
  ghost:
    "bg-transparent text-[#5C5952] hover:bg-[#EFECE3] hover:text-[#1F1E1C] border border-transparent",
  danger:
    "bg-[#FDF0ED] text-[#A63A26] border border-[#EBC6BE] hover:bg-[#F9E1DC] hover:border-[#DFABA0]",
};

const SIZE_CLASSES: Record<NonNullable<UiButtonProps["size"]>, string> = {
  sm: "h-8 px-3 text-xs gap-1.5 rounded-[10px]",
  md: "h-9 px-4 text-sm gap-2 rounded-[12px]",
  lg: "h-11 px-5 text-sm gap-2 rounded-[12px]",
};

export const Button = forwardRef<HTMLButtonElement, UiButtonProps>(
  (
    {
      variant = "primary",
      size = "md",
      loading = false,
      disabled,
      iconLeft,
      iconRight,
      className,
      children,
      type = "button",
      ...props
    },
    ref
  ) => {
    const isDisabled = disabled || loading;

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        className={cn(
          "inline-flex items-center justify-center font-medium transition-colors duration-150 select-none whitespace-nowrap",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C96442] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF9F5]",
          "disabled:opacity-50 disabled:pointer-events-none cursor-pointer",
          VARIANT_CLASSES[variant],
          SIZE_CLASSES[size],
          className
        )}
        {...props}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin shrink-0" strokeWidth={1.5} />
        ) : iconLeft ? (
          <span className="shrink-0 inline-flex items-center">{iconLeft}</span>
        ) : null}
        {children}
        {!loading && iconRight ? (
          <span className="shrink-0 inline-flex items-center">{iconRight}</span>
        ) : null}
      </button>
    );
  }
);

Button.displayName = "Button";
