"use client";

import { useEffect, useRef, useState } from "react";
import {
  Bike,
  Bus,
  Car,
  ExternalLink,
  Footprints,
  Loader2,
  MoreHorizontal,
  Plane,
  Receipt,
  RefreshCw,
  Ship,
  TrainFront,
  TramFront,
  X,
} from "lucide-react";
import {
  TRANSIT_MODES,
  type PlaceBlock,
  type TransitMode,
} from "@/types/domain";
import type { TransitConnectorProps } from "@/types/contracts";
import { formatCurrency } from "@/components/vault/categoryStyles";

export const TRANSIT_MODE_META: Record<
  TransitMode,
  { label: string; Icon: typeof Footprints; gmapsMode: string }
> = {
  walk: { label: "Walk", Icon: Footprints, gmapsMode: "walking" },
  metro: { label: "Metro", Icon: TrainFront, gmapsMode: "transit" },
  train: { label: "Train", Icon: TrainFront, gmapsMode: "transit" },
  tram: { label: "Tram", Icon: TramFront, gmapsMode: "transit" },
  shinkansen: { label: "Shinkansen", Icon: TrainFront, gmapsMode: "transit" },
  bus: { label: "Bus", Icon: Bus, gmapsMode: "transit" },
  taxi: { label: "Taxi", Icon: Car, gmapsMode: "driving" },
  drive: { label: "Drive", Icon: Car, gmapsMode: "driving" },
  bike: { label: "Bike", Icon: Bike, gmapsMode: "bicycling" },
  ferry: { label: "Ferry", Icon: Ship, gmapsMode: "transit" },
  flight: { label: "Flight", Icon: Plane, gmapsMode: "transit" },
  other: { label: "Other", Icon: MoreHorizontal, gmapsMode: "transit" },
};

function buildGoogleMapsDirectionsUrl(
  from: PlaceBlock,
  to: PlaceBlock,
  mode: TransitMode
): string {
  const origin =
    from.lat !== null && from.lng !== null
      ? `${from.lat},${from.lng}`
      : from.address || from.title;
  const destination =
    to.lat !== null && to.lng !== null
      ? `${to.lat},${to.lng}`
      : to.address || to.title;
  const travelmode = TRANSIT_MODE_META[mode]?.gmapsMode ?? "transit";
  return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
    origin
  )}&destination=${encodeURIComponent(destination)}&travelmode=${travelmode}`;
}

function formatDistance(distanceM: number | null): string | null {
  if (distanceM === null || distanceM === undefined) return null;
  if (distanceM < 1000) return `${Math.round(distanceM)} m`;
  return `${(distanceM / 1000).toFixed(1)} km`;
}

export function TransitConnector({
  segment,
  fromBlock,
  toBlock,
  readOnly = false,
  onUpdateSegment,
  onReestimate,
  onSplitCost,
}: TransitConnectorProps) {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [reestimating, setReestimating] = useState(false);

  // Local draft fields inside popover
  const [lineName, setLineName] = useState(segment.line_name ?? "");
  const [durationMin, setDurationMin] = useState(
    segment.duration_min !== null ? String(segment.duration_min) : ""
  );
  const [costAmount, setCostAmount] = useState(
    segment.cost_amount !== null ? String(segment.cost_amount) : ""
  );
  const [costCurrency, setCostCurrency] = useState(
    segment.cost_currency ?? "JPY"
  );
  const [notes, setNotes] = useState(segment.notes ?? "");

  const popoverRef = useRef<HTMLDivElement>(null);

  const [prevSegment, setPrevSegment] = useState(segment);
  if (segment !== prevSegment) {
    setPrevSegment(segment);
    setLineName(segment.line_name ?? "");
    setDurationMin(
      segment.duration_min !== null ? String(segment.duration_min) : ""
    );
    setCostAmount(
      segment.cost_amount !== null ? String(segment.cost_amount) : ""
    );
    setCostCurrency(segment.cost_currency ?? "JPY");
    setNotes(segment.notes ?? "");
  }

  useEffect(() => {
    if (!popoverOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node)
      ) {
        setPopoverOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [popoverOpen]);

  const meta = TRANSIT_MODE_META[segment.mode] ?? TRANSIT_MODE_META.walk;
  const ModeIcon = meta.Icon;
  const distStr = formatDistance(segment.distance_m);
  const directionsUrl = buildGoogleMapsDirectionsUrl(
    fromBlock,
    toBlock,
    segment.mode
  );

  const handleModeSwitch = (mode: TransitMode) => {
    onUpdateSegment?.(segment.id, {
      mode,
      is_manual_override: true,
    });
  };

  const handleSaveDetails = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedDur =
      durationMin.trim() === "" ? null : Number.parseInt(durationMin, 10);
    const parsedCost =
      costAmount.trim() === "" ? null : Number.parseFloat(costAmount);

    onUpdateSegment?.(segment.id, {
      line_name: lineName.trim() || null,
      duration_min:
        parsedDur !== null && !Number.isNaN(parsedDur)
          ? Math.max(0, parsedDur)
          : null,
      cost_amount:
        parsedCost !== null && !Number.isNaN(parsedCost)
          ? Math.max(0, parsedCost)
          : null,
      cost_currency: costCurrency.trim().toUpperCase() || "JPY",
      notes: notes.trim() || null,
      is_manual_override: true,
    });
    setPopoverOpen(false);
  };

  const handleReestimate = async () => {
    if (!onReestimate) return;
    setReestimating(true);
    try {
      await onReestimate(segment);
    } finally {
      setReestimating(false);
    }
  };

  const summaryParts: string[] = [];
  summaryParts.push(segment.line_name?.trim() || meta.label);
  if (segment.duration_min !== null) {
    summaryParts.push(`${segment.duration_min}m`);
  }
  if (distStr) {
    summaryParts.push(distStr);
  }
  if (segment.cost_amount !== null && segment.cost_amount > 0) {
    summaryParts.push(
      formatCurrency(segment.cost_amount, segment.cost_currency ?? "JPY")
    );
  }

  return (
    <div className="relative flex items-center py-2.5 pl-4">
      {/* Vertical dashed thread */}
      <div
        aria-hidden="true"
        className="absolute left-8 top-0 bottom-0 w-px border-l border-dashed border-[#C9C3B5]"
      />

      <div className="relative z-10 flex flex-wrap items-center gap-2 pl-2">
        <button
          type="button"
          onClick={() => !readOnly && setPopoverOpen((v) => !v)}
          disabled={readOnly}
          className={`inline-flex items-center gap-1.5 rounded-full border border-[#DDD8CC] bg-[#FAF9F5] px-3 py-1 text-xs text-[#5C5952] shadow-[0_1px_2px_rgba(31,30,28,0.03)] transition-colors ${
            readOnly
              ? "cursor-default"
              : "hover:border-[#C96442]/60 hover:bg-[#FFFFFF] hover:text-[#1F1E1C]"
          }`}
        >
          <ModeIcon className="h-3.5 w-3.5 text-[#C96442]" strokeWidth={1.5} />
          <span className="font-tabular font-medium">
            {summaryParts.join(" · ")}
          </span>
        </button>

        {segment.notes && (
          <span className="max-w-[220px] truncate text-[11px] italic text-[#8C887E]">
            {segment.notes}
          </span>
        )}

        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          title="Open live directions in Google Maps"
          className="inline-flex items-center gap-1 rounded-full border border-transparent px-2 py-0.5 text-[11px] font-medium text-[#5C5952] transition-colors hover:border-[#DDD8CC] hover:bg-[#FFFFFF] hover:text-[#C96442]"
        >
          <span>Directions</span>
          <ExternalLink className="h-3 w-3" strokeWidth={1.5} />
        </a>

        {!readOnly && onSplitCost && (
          <button
            type="button"
            onClick={() => onSplitCost(segment, fromBlock, toBlock)}
            title="Split transit fare with trip members"
            className="inline-flex items-center gap-1 rounded-full border border-transparent px-2 py-0.5 text-[11px] font-medium text-[#5C5952] transition-colors hover:border-[#DDD8CC] hover:bg-[#FFFFFF] hover:text-[#C96442]"
          >
            <Receipt className="h-3 w-3" strokeWidth={1.5} />
            <span>Split</span>
          </button>
        )}
      </div>

      {/* Inline Editor Popover */}
      {popoverOpen && !readOnly && (
        <div
          ref={popoverRef}
          className="absolute left-6 top-10 z-30 w-80 rounded-2xl border border-[#DDD8CC] bg-[#FFFFFF] p-3.5 shadow-[0_14px_36px_rgba(31,30,28,0.14)]"
        >
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-xs font-semibold text-[#1F1E1C]">
              Edit Transit Segment
            </span>
            <button
              type="button"
              onClick={() => setPopoverOpen(false)}
              aria-label="Close transit editor"
              className="rounded-full p-1 text-[#8C887E] hover:bg-[#EFECE3] hover:text-[#1F1E1C]"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          </div>

          {/* 12 Transport Mode Pills */}
          <div className="mb-3 grid grid-cols-4 gap-1">
            {TRANSIT_MODES.map((m) => {
              const mMeta = TRANSIT_MODE_META[m];
              const Icon = mMeta.Icon;
              const active = segment.mode === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => handleModeSwitch(m)}
                  className={`flex flex-col items-center gap-0.5 rounded-xl border px-1.5 py-1.5 text-[10px] font-medium transition-colors ${
                    active
                      ? "border-[#C96442] bg-[#F9EAE4] text-[#C96442]"
                      : "border-[#E8E4DA] bg-[#FAF9F5] text-[#5C5952] hover:bg-[#EFECE3]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span className="truncate">{mMeta.label}</span>
                </button>
              );
            })}
          </div>

          <form onSubmit={handleSaveDetails} className="space-y-2.5">
            <div>
              <label className="mb-0.5 block text-[11px] font-medium text-[#5C5952]">
                Line / Route Name
              </label>
              <input
                type="text"
                value={lineName}
                onChange={(e) => setLineName(e.target.value)}
                placeholder="e.g. JR Yamanote Line, Ginza Line"
                className="w-full rounded-lg border border-[#DDD8CC] bg-[#FAF9F5] px-2.5 py-1.5 text-xs text-[#1F1E1C] focus:border-[#C96442] focus:bg-[#FFFFFF] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-0.5 block text-[11px] font-medium text-[#5C5952]">
                  Min
                </label>
                <input
                  type="number"
                  min={0}
                  max={2880}
                  value={durationMin}
                  onChange={(e) => setDurationMin(e.target.value)}
                  className="font-tabular w-full rounded-lg border border-[#DDD8CC] bg-[#FAF9F5] px-2 py-1.5 text-xs text-[#1F1E1C] focus:border-[#C96442] focus:bg-[#FFFFFF] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-0.5 block text-[11px] font-medium text-[#5C5952]">
                  Fare
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={costAmount}
                  onChange={(e) => setCostAmount(e.target.value)}
                  placeholder="0"
                  className="font-tabular w-full rounded-lg border border-[#DDD8CC] bg-[#FAF9F5] px-2 py-1.5 text-xs text-[#1F1E1C] focus:border-[#C96442] focus:bg-[#FFFFFF] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-0.5 block text-[11px] font-medium text-[#5C5952]">
                  Currency
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={costCurrency}
                  onChange={(e) =>
                    setCostCurrency(e.target.value.toUpperCase())
                  }
                  className="font-tabular w-full rounded-lg border border-[#DDD8CC] bg-[#FAF9F5] px-2 py-1.5 text-xs uppercase text-[#1F1E1C] focus:border-[#C96442] focus:bg-[#FFFFFF] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-0.5 block text-[11px] font-medium text-[#5C5952]">
                Notes
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Take Exit 3B, tap Suica..."
                className="w-full rounded-lg border border-[#DDD8CC] bg-[#FAF9F5] px-2.5 py-1.5 text-xs text-[#1F1E1C] focus:border-[#C96442] focus:bg-[#FFFFFF] focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              {onReestimate ? (
                <button
                  type="button"
                  disabled={reestimating}
                  onClick={() => void handleReestimate()}
                  className="inline-flex items-center gap-1 rounded-full border border-[#DDD8CC] bg-[#FAF9F5] px-2.5 py-1 text-[11px] font-medium text-[#5C5952] hover:bg-[#EFECE3] hover:text-[#1F1E1C] disabled:opacity-50"
                >
                  {reestimating ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3 w-3" strokeWidth={1.5} />
                  )}
                  Re-estimate route
                </button>
              ) : (
                <span />
              )}

              <button
                type="submit"
                className="rounded-full bg-[#C96442] px-3.5 py-1 text-xs font-medium text-[#FFFFFF] hover:bg-[#B55434]"
              >
                Apply
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
