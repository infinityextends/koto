"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, MapPin, Train } from "lucide-react";
import type { CitySubcardProps } from "@/types/contracts";
import { cn } from "@/components/ui/cn";
import { DaySubcard } from "./DaySubcard";
import { formatBudgetList, formatDateRange } from "./formatHelpers";

export function CitySubcard({
  destination,
  isExpanded,
  onToggle,
  onSelectDay,
  selectedDayId,
  budgetSummary,
  readOnly = false,
}: CitySubcardProps) {
  const dateLabel = formatDateRange(
    destination.start_date,
    destination.end_date
  );
  const cityBudget = formatBudgetList(
    budgetSummary?.by_destination?.[destination.id]
  );
  const dayCount = destination.days.length;

  return (
    <div className="relative pl-6">
      {/* Vertical structural thread */}
      <div
        aria-hidden="true"
        className="absolute left-2.5 top-0 bottom-0 w-px bg-[#DDD8CC]"
      />

      {/* Thread node */}
      <div
        aria-hidden="true"
        className={cn(
          "absolute left-[5px] top-6 h-2.5 w-2.5 rounded-full border-2 transition-colors",
          isExpanded
            ? "border-[#C96442] bg-[#F9EAE4]"
            : "border-[#C9C3B5] bg-[#FAF9F5]"
        )}
      />

      {destination.arrival_transit_summary ? (
        <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-[#CFE0E6] bg-[#EDF3F5] px-2.5 py-0.5 text-[11px] font-medium text-[#3B6073]">
          <Train className="h-3 w-3 shrink-0" strokeWidth={1.5} />
          <span>{destination.arrival_transit_summary}</span>
        </div>
      ) : null}

      <div className="rounded-[14px] border border-[#E8E4DA] bg-[#F7F5EF] transition-colors">
        <button
          type="button"
          onClick={() => onToggle(destination.id)}
          aria-expanded={isExpanded}
          className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left rounded-[14px] transition-colors hover:bg-[#EFECE3]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C96442]"
        >
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-editorial text-lg font-medium text-[#1F1E1C] leading-snug">
                {destination.name}
              </h3>
              {destination.region ? (
                <span className="inline-flex items-center gap-1 text-xs text-[#8C887E]">
                  <MapPin className="h-3 w-3" strokeWidth={1.5} />
                  {destination.region}
                </span>
              ) : null}
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#5C5952]">
              <span className="font-tabular">
                {dayCount} {dayCount === 1 ? "Day" : "Days"}
              </span>
              {dateLabel ? (
                <>
                  <span className="text-[#8C887E]">·</span>
                  <span>{dateLabel}</span>
                </>
              ) : null}
              {cityBudget ? (
                <>
                  <span className="text-[#8C887E]">·</span>
                  <span className="font-tabular font-medium text-[#1F1E1C]">
                    {cityBudget}
                  </span>
                </>
              ) : null}
            </div>
          </div>

          <ChevronDown
            className={cn(
              "h-4 w-4 shrink-0 text-[#8C887E] transition-transform duration-200",
              isExpanded && "rotate-180"
            )}
            strokeWidth={1.5}
          />
        </button>

        <AnimatePresence initial={false}>
          {isExpanded ? (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 28 }}
              className="overflow-hidden"
            >
              <div className="space-y-2.5 border-t border-[#E8E4DA] px-4 py-3.5">
                {destination.notes ? (
                  <p className="text-xs text-[#5C5952] leading-relaxed pb-1">
                    {destination.notes}
                  </p>
                ) : null}

                {destination.days.length > 0 ? (
                  destination.days.map((day) => (
                    <DaySubcard
                      key={day.id}
                      day={day}
                      isSelected={selectedDayId === day.id}
                      onSelectDay={onSelectDay}
                      readOnly={readOnly}
                    />
                  ))
                ) : (
                  <p className="py-2 text-xs text-[#8C887E]">
                    No days added to this city yet.
                  </p>
                )}
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}
