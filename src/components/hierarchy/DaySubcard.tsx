"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, ChevronDown, Clock, MapPin } from "lucide-react";
import type { DaySubcardProps } from "@/types/contracts";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/components/ui/cn";
import { formatDateRange, formatDistanceKm } from "./formatHelpers";

export function DaySubcard({
  day,
  isSelected = false,
  onSelectDay,
  readOnly = false,
}: DaySubcardProps) {
  const [previewOpen, setPreviewOpen] = useState(false);

  const stopCount = day.items.length;
  const totalDistanceM = day.transit_segments.reduce(
    (sum, seg) => sum + (seg.distance_m ?? 0),
    0
  );
  const distanceLabel = formatDistanceKm(totalDistanceM);
  const dateLabel = formatDateRange(day.date, null);

  return (
    <div
      className={cn(
        "rounded-[12px] border transition-all duration-150",
        isSelected
          ? "border-[#C96442] bg-[#FFFFFF] shadow-[0_2px_10px_rgba(201,100,66,0.12)]"
          : "border-[#E8E4DA] bg-[#FFFFFF] hover:border-[#C9C3B5]"
      )}
    >
      <div className="flex flex-col gap-2.5 p-3.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
        <button
          type="button"
          onClick={() => onSelectDay(day.id)}
          className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C96442] rounded-lg"
        >
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span
              className={cn(
                "font-tabular inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium",
                isSelected
                  ? "bg-[#F9EAE4] text-[#B55434]"
                  : "bg-[#F7F5EF] text-[#5C5952]"
              )}
            >
              Day {day.day_number}
            </span>
            {dateLabel ? (
              <span className="whitespace-nowrap text-xs text-[#8C887E]">{dateLabel}</span>
            ) : null}
            <span className="text-xs text-[#8C887E]">·</span>
            <span className="font-tabular whitespace-nowrap text-xs text-[#5C5952]">
              {stopCount} {stopCount === 1 ? "Stop" : "Stops"}
            </span>
            {distanceLabel ? (
              <>
                <span className="text-xs text-[#8C887E]">·</span>
                <span className="font-tabular whitespace-nowrap text-xs text-[#5C5952]">
                  {distanceLabel}
                </span>
              </>
            ) : null}
          </div>

          <h4 className="mt-1.5 font-editorial text-base font-medium text-[#1F1E1C] leading-snug">
            {day.title}
          </h4>

          {stopCount > 0 ? (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {day.items.slice(0, 5).map((item) => (
                <Badge
                  key={item.id}
                  category={item.block.category}
                  className="max-w-[160px] truncate"
                >
                  {item.block.title}
                </Badge>
              ))}
              {stopCount > 5 ? (
                <Badge variant="subtle" className="font-tabular">
                  +{stopCount - 5} more
                </Badge>
              ) : null}
            </div>
          ) : (
            <p className="mt-1.5 text-xs text-[#8C887E]">
              {readOnly
                ? "No stops scheduled for this day."
                : "Empty day — open studio to drag blocks from the Vault."}
            </p>
          )}
        </button>

        <div className="flex shrink-0 items-center gap-1">
          {stopCount > 0 ? (
            <button
              type="button"
              onClick={() => setPreviewOpen((prev) => !prev)}
              aria-expanded={previewOpen}
              aria-label={`Toggle preview for Day ${day.day_number}`}
              className="rounded-[8px] p-1.5 text-[#8C887E] transition-colors hover:bg-[#EFECE3] hover:text-[#1F1E1C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C96442]"
            >
              <ChevronDown
                className={cn(
                  "h-4 w-4 transition-transform duration-200",
                  previewOpen && "rotate-180"
                )}
                strokeWidth={1.5}
              />
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => onSelectDay(day.id)}
            aria-label={`Open Day ${day.day_number} Timeline`}
            className={cn(
              "inline-flex items-center gap-1 rounded-[8px] px-2.5 py-1.5 text-xs font-medium transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C96442]",
              isSelected
                ? "bg-[#C96442] text-[#FFFFFF]"
                : "bg-[#F7F5EF] text-[#5C5952] hover:bg-[#EFECE3] hover:text-[#1F1E1C]"
            )}
          >
            <span>{readOnly ? "Inspect" : "Studio"}</span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {previewOpen && stopCount > 0 ? (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 30 }}
            className="overflow-hidden border-t border-[#E8E4DA] bg-[#FAF9F5]/80"
          >
            <div className="space-y-2 px-3.5 py-3">
              {day.items.map((item, idx) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="font-tabular w-12 shrink-0 text-[#8C887E]">
                      {item.start_time ?? `#${idx + 1}`}
                    </span>
                    <span className="truncate font-medium text-[#1F1E1C]">
                      {item.block.title}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 text-[#8C887E]">
                    {item.block.address ? (
                      <MapPin className="h-3 w-3" strokeWidth={1.5} />
                    ) : null}
                    <span className="font-tabular inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" strokeWidth={1.5} />
                      {item.duration_min}m
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
