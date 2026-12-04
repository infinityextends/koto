"use client";

import { ArrowUpRight, Calendar, MapPin, Pencil, Trash2 } from "lucide-react";
import type { TripCardProps } from "@/types/contracts";
import type { TripWithTree } from "@/types/domain";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { formatBudgetList, formatDateRange } from "./formatHelpers";

function isTripWithTree(
  trip: TripCardProps["trip"]
): trip is TripWithTree {
  return "destinations" in trip && Array.isArray(trip.destinations);
}

export function TripCard({
  trip,
  stopCount,
  cityCount,
  budgetSummary,
  onOpen,
  onEdit,
  onDelete,
}: TripCardProps) {
  const treeTrip = isTripWithTree(trip) ? trip : null;
  const resolvedCityCount =
    cityCount ?? (treeTrip ? treeTrip.destinations.length : undefined);
  const resolvedStopCount =
    stopCount ?? (treeTrip ? treeTrip.place_blocks.length : undefined);
  const dateLabel = formatDateRange(trip.start_date, trip.end_date);
  const budgetLabel = formatBudgetList(budgetSummary?.by_currency);

  return (
    <Card
      interactive
      className="group relative flex flex-col justify-between p-5 transition-all"
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] border border-[#E8E4DA] text-xl"
            style={{ backgroundColor: trip.cover_color || "#EFECE6" }}
            aria-hidden="true"
          >
            {trip.cover_emoji || "✦"}
          </div>

          <div className="flex items-center gap-1">
            {trip.country_code ? (
              <Badge variant="subtle" className="font-tabular uppercase">
                {trip.country_code}
              </Badge>
            ) : null}
            {onEdit ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit(trip.id);
                }}
                aria-label={`Edit ${trip.title}`}
                title="Edit trip details"
                className="rounded-[10px] p-1.5 text-[#8C887E] transition-all hover:bg-[#EFECE3] hover:text-[#1F1E1C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C96442]"
              >
                <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            ) : null}
            {onDelete ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(trip.id);
                }}
                aria-label={`Delete ${trip.title}`}
                title="Delete trip"
                className="rounded-[10px] p-1.5 text-[#8C887E] transition-all hover:bg-[#FDF0ED] hover:text-[#A63A26] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C96442]"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            ) : null}
          </div>
        </div>

        <div className="mt-4">
          <h3 className="font-editorial text-xl font-medium text-[#1F1E1C] leading-snug">
            {trip.title}
          </h3>
          {trip.subtitle ? (
            <p className="mt-1 line-clamp-2 text-sm text-[#5C5952] leading-relaxed">
              {trip.subtitle}
            </p>
          ) : null}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-[#5C5952]">
          {dateLabel ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F7F5EF] px-2.5 py-1 border border-[#E8E4DA]">
              <Calendar className="h-3.5 w-3.5 text-[#8C887E]" strokeWidth={1.5} />
              <span>{dateLabel}</span>
            </span>
          ) : null}

          {typeof resolvedCityCount === "number" ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#F7F5EF] px-2.5 py-1 border border-[#E8E4DA]">
              <MapPin className="h-3.5 w-3.5 text-[#8C887E]" strokeWidth={1.5} />
              <span className="font-tabular">{resolvedCityCount}</span>
              <span>{resolvedCityCount === 1 ? "City" : "Cities"}</span>
            </span>
          ) : null}

          {typeof resolvedStopCount === "number" ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#F7F5EF] px-2.5 py-1 border border-[#E8E4DA]">
              <span className="font-tabular">{resolvedStopCount}</span>
              <span>{resolvedStopCount === 1 ? "Block" : "Blocks"}</span>
            </span>
          ) : null}
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-[#E8E4DA] pt-3.5">
        <div className="text-xs text-[#8C887E]">
          {budgetLabel ? (
            <span className="font-tabular font-medium text-[#5C5952]">
              {budgetLabel}
            </span>
          ) : (
            <span>Private workspace</span>
          )}
        </div>

        {onOpen ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onOpen(trip.id)}
            iconRight={<ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />}
          >
            Open
          </Button>
        ) : null}
      </div>
    </Card>
  );
}
