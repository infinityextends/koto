"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { cn } from "./cn";

export type ToastVariant = "default" | "success" | "error";

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant?: ToastVariant;
  durationMs?: number;
}

type Listener = (items: ToastItem[]) => void;

let toastList: ToastItem[] = [];
const listeners = new Set<Listener>();

function emit() {
  for (const listener of listeners) {
    listener(toastList);
  }
}

export function toast(input: Omit<ToastItem, "id">): string {
  const id = `koto-toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const item: ToastItem = {
    id,
    variant: "default",
    durationMs: 3600,
    ...input,
  };
  toastList = [...toastList.slice(-3), item];
  emit();

  if (item.durationMs && item.durationMs > 0) {
    setTimeout(() => {
      dismissToast(id);
    }, item.durationMs);
  }

  return id;
}

export function dismissToast(id: string) {
  toastList = toastList.filter((item) => item.id !== id);
  emit();
}

export function useToast() {
  return { toast, dismissToast };
}

export function ToastViewport() {
  const [items, setItems] = useState<ToastItem[]>(toastList);

  useEffect(() => {
    listeners.add(setItems);
    return () => {
      listeners.delete(setItems);
    };
  }, []);

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-[60] flex w-full max-w-sm flex-col gap-2 pointer-events-none px-4 sm:px-0"
    >
      <AnimatePresence initial={false}>
        {items.map((item) => {
          const isError = item.variant === "error";
          const isSuccess = item.variant === "success";
          return (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.16 }}
              className={cn(
                "pointer-events-auto flex items-start gap-3 rounded-[14px] border p-3.5 shadow-[0_8px_24px_rgba(31,30,28,0.12)]",
                isError
                  ? "border-[#EBC6BE] bg-[#FDF0ED] text-[#A63A26]"
                  : isSuccess
                    ? "border-[#CEE0D5] bg-[#EBF2EE] text-[#38664D]"
                    : "border-[#DDD8CC] bg-[#FFFFFF] text-[#1F1E1C]"
              )}
            >
              <span className="mt-0.5 shrink-0">
                {isError ? (
                  <AlertCircle className="h-4 w-4" strokeWidth={1.5} />
                ) : isSuccess ? (
                  <CheckCircle2 className="h-4 w-4" strokeWidth={1.5} />
                ) : (
                  <Info className="h-4 w-4 text-[#C96442]" strokeWidth={1.5} />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium leading-snug">{item.title}</p>
                {item.description ? (
                  <p className="mt-0.5 text-xs opacity-85 leading-relaxed">
                    {item.description}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(item.id)}
                aria-label="Dismiss notification"
                className="rounded-lg p-1 opacity-60 hover:opacity-100 transition-opacity"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <ToastViewport />
    </>
  );
}
