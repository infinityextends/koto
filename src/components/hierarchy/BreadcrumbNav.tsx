"use client";

import { ChevronRight } from "lucide-react";
import type { BreadcrumbNavProps } from "@/types/contracts";

export function BreadcrumbNav({
  tripTitle,
  destinationName,
  dayTitle,
  onNavigateTrip,
  onNavigateDestination,
}: BreadcrumbNavProps) {
  return (
    <nav
      aria-label="Itinerary breadcrumb"
      className="flex flex-wrap items-center gap-1.5 text-sm text-[#5C5952]"
    >
      {onNavigateTrip ? (
        <button
          type="button"
          onClick={onNavigateTrip}
          className="font-editorial text-base font-medium text-[#1F1E1C] transition-colors hover:text-[#C96442] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C96442] rounded px-1 -mx-1"
        >
          {tripTitle}
        </button>
      ) : (
        <span className="font-editorial text-base font-medium text-[#1F1E1C]">
          {tripTitle}
        </span>
      )}

      {destinationName ? (
        <>
          <ChevronRight
            className="h-3.5 w-3.5 text-[#8C887E] shrink-0"
            strokeWidth={1.5}
          />
          {onNavigateDestination ? (
            <button
              type="button"
              onClick={onNavigateDestination}
              className="transition-colors hover:text-[#C96442] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C96442] rounded px-1 -mx-1"
            >
              {destinationName}
            </button>
          ) : (
            <span className="text-[#5C5952]">{destinationName}</span>
          )}
        </>
      ) : null}

      {dayTitle ? (
        <>
          <ChevronRight
            className="h-3.5 w-3.5 text-[#8C887E] shrink-0"
            strokeWidth={1.5}
          />
          <span className="rounded-full bg-[#F9EAE4] px-2.5 py-0.5 text-xs font-medium text-[#B55434]">
            {dayTitle}
          </span>
        </>
      ) : null}
    </nav>
  );
}
