"use client";

import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import type { UiDialogProps } from "@/types/contracts";
import { cn } from "./cn";

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  maxWidthClassName = "max-w-lg",
}: UiDialogProps) {
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onOpenChange(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onOpenChange]);

  return (
    <AnimatePresence>
      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby={title ? "koto-dialog-title" : undefined}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => onOpenChange(false)}
            className="fixed inset-0 bg-[#1F1E1C]/28 backdrop-blur-[2px]"
            aria-hidden="true"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
            className={cn(
              "relative z-10 w-full rounded-[16px] border border-[#DDD8CC] bg-[#FFFFFF] p-6 shadow-[0_16px_48px_rgba(31,30,28,0.14)] max-h-[90vh] overflow-y-auto",
              maxWidthClassName
            )}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                {title ? (
                  <h2
                    id="koto-dialog-title"
                    className="font-editorial text-xl font-medium text-[#1F1E1C] leading-snug"
                  >
                    {title}
                  </h2>
                ) : null}
                {description ? (
                  <p className="text-sm text-[#5C5952] leading-relaxed">
                    {description}
                  </p>
                ) : null}
              </div>

              <button
                type="button"
                onClick={() => onOpenChange(false)}
                aria-label="Close dialog"
                className="rounded-[10px] p-1.5 text-[#8C887E] transition-colors hover:bg-[#EFECE3] hover:text-[#1F1E1C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C96442]"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className={title || description ? "mt-5" : ""}>{children}</div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
