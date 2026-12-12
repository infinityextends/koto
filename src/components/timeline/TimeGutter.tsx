"use client";

import { AlertTriangle } from "lucide-react";
import type { TimeGutterProps } from "@/types/contracts";
import { formatDuration } from "@/components/vault/categoryStyles";

export function parseTimeToMinutes(time: string | null): number | null {
  if (!time) return null;
  const match = /^(\d{1,2}):(\d{2})/.exec(time.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const mins = Number(match[2]);
  if (hours < 0 || hours > 23 || mins < 0 || mins > 59) return null;
  return hours * 60 + mins;
}

export function formatMinutesToHHMM(totalMinutes: number): string {
  const normalized = ((totalMinutes % 1440) + 1440) % 1440;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function computeEndTime(
  startTime: string | null,
  durationMin: number
): string | null {
  const start = parseTimeToMinutes(startTime);
  if (start === null) return null;
  return formatMinutesToHHMM(start + durationMin);
}

export function TimeGutter({ items, overlaps }: TimeGutterProps) {
  const overlapMap = new Map<string, number>();
  for (const ov of overlaps) {
    overlapMap.set(
      ov.itemAId,
      Math.max(overlapMap.get(ov.itemAId) ?? 0, ov.overlapMinutes)
    );
    overlapMap.set(
      ov.itemBId,
      Math.max(overlapMap.get(ov.itemBId) ?? 0, ov.overlapMinutes)
    );
  }

  return (
    <div
      aria-label="Chronological time gutter"
      className="relative flex w-[56px] sm:w-[72px] shrink-0 flex-col items-end pr-2 sm:pr-3 pt-1 select-none"
    >
      {/* Vertical dotted spine */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-[5px] top-3 bottom-3 w-px border-r border-dotted border-[#C9C3B5]"
      />

      <div className="space-y-4 w-full">
        {items.map((item) => {
          const overlapMins = overlapMap.get(item.id) ?? 0;
          const endTime = computeEndTime(item.start_time, item.duration_min);
          return (
            <div
              key={item.id}
              className="relative flex flex-col items-end pr-2 text-right"
            >
              {/* Node dot on spine */}
              <span
                aria-hidden="true"
                className={`absolute -right-[1px] top-1.5 h-2.5 w-2.5 rounded-full border-2 ${
                  overlapMins > 0
                    ? "border-[#94621D] bg-[#FDF5E6]"
                    : "border-[#C96442] bg-[#FAF9F5]"
                }`}
              />

              <span className="font-tabular text-xs font-medium text-[#1F1E1C]">
                {item.start_time ? item.start_time.slice(0, 5) : "--:--"}
              </span>
              {endTime && (
                <span className="font-tabular text-[10px] text-[#8C887E]">
                  {endTime}
                </span>
              )}
              <span className="font-tabular text-[10px] text-[#8C887E]">
                {formatDuration(item.duration_min)}
              </span>

              {overlapMins > 0 && (
                <span
                  title={`Overlaps by ${overlapMins}m`}
                  className="mt-0.5 inline-flex items-center gap-0.5 rounded-full bg-[#FDF5E6] px-1.5 py-0.5 font-tabular text-[9px] font-medium text-[#94621D] border border-[#EAD7B7]"
                >
                  <AlertTriangle className="h-2.5 w-2.5" strokeWidth={1.75} />
                  -{overlapMins}m
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
