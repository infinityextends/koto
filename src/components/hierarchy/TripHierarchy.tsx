"use client";

import { useEffect } from "react";
import { Calendar, Layers } from "lucide-react";
import type { TripHierarchyProps } from "@/types/contracts";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { CitySubcard } from "./CitySubcard";
import { formatDateRange } from "./formatHelpers";

export function TripHierarchy({
  trip,
  selectedDayId,
  onSelectDay,
  readOnly = false,
}: TripHierarchyProps) {
  const expandedCityIds = useWorkspaceStore((s) => s.expandedCityIds);
  const toggleCityExpanded = useWorkspaceStore((s) => s.toggleCityExpanded);
  const expandCities = useWorkspaceStore((s) => s.expandCities);

  useEffect(() => {
    const uninitialized = trip.destinations
      .map((d) => d.id)
      .filter((id) => expandedCityIds[id] === undefined);

    if (uninitialized.length > 0) {
      expandCities(uninitialized);
    }
  }, [trip.destinations, expandedCityIds, expandCities]);

  const dateLabel = formatDateRange(trip.start_date, trip.end_date);
  const totalDays = trip.destinations.reduce(
    (sum, dest) => sum + dest.days.length,
    0
  );

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E8E4DA] pb-5">
        <div className="flex items-start gap-3.5">
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] border border-[#E8E4DA] text-2xl"
            style={{ backgroundColor: trip.cover_color || "#EFECE6" }}
            aria-hidden="true"
          >
            {trip.cover_emoji || "✦"}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-editorial text-2xl font-medium text-[#1F1E1C] leading-tight">
                {trip.title}
              </h2>
              {trip.country_code ? (
                <Badge variant="subtle" className="font-tabular uppercase">
                  {trip.country_code}
                </Badge>
              ) : null}
            </div>
            {trip.subtitle ? (
              <p className="mt-1 text-sm text-[#5C5952] leading-relaxed">
                {trip.subtitle}
              </p>
            ) : null}
            <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs text-[#5C5952]">
              {dateLabel ? (
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-[#8C887E]" strokeWidth={1.5} />
                  {dateLabel}
                </span>
              ) : null}
              <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-1">
                <Layers className="h-3.5 w-3.5 shrink-0 text-[#8C887E]" strokeWidth={1.5} />
                <span className="whitespace-nowrap">
                  <span className="font-tabular">{trip.destinations.length}</span>{" "}
                  {trip.destinations.length === 1 ? "City" : "Cities"}
                </span>
                <span>·</span>
                <span className="whitespace-nowrap">
                  <span className="font-tabular">{totalDays}</span>{" "}
                  {totalDays === 1 ? "Day" : "Days"}
                </span>
                <span>·</span>
                <span className="whitespace-nowrap">
                  <span className="font-tabular">{trip.place_blocks.length}</span>{" "}
                  {trip.place_blocks.length === 1 ? "Block" : "Blocks"}
                </span>
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-5 space-y-4">
        {trip.destinations.length > 0 ? (
          trip.destinations.map((destination) => (
            <CitySubcard
              key={destination.id}
              destination={destination}
              isExpanded={expandedCityIds[destination.id] ?? true}
              onToggle={toggleCityExpanded}
              onSelectDay={onSelectDay}
              selectedDayId={selectedDayId}
              readOnly={readOnly}
            />
          ))
        ) : (
          <p className="py-6 text-center text-sm text-[#8C887E]">
            No destinations added to this trip yet.
          </p>
        )}
      </div>
    </Card>
  );
}
