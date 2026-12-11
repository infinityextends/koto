"use client";

import { useMemo, useState } from "react";
import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import {
  Clock,
  GripVertical,
  Redo2,
  Sparkles,
  Undo2,
  Wand2,
} from "lucide-react";
import type {
  PlaceBlock,
  TimeOverlap,
  TimelineItemWithBlock,
  TransitSegment,
} from "@/types/domain";
import type { DayTimelineStudioProps } from "@/types/contracts";
import { TimeGutter, parseTimeToMinutes } from "./TimeGutter";
import { TimelineBlockCard } from "./TimelineBlockCard";
import { TransitConnector } from "./TransitConnector";
import {
  CATEGORY_META,
  formatCurrency,
  formatDuration,
} from "@/components/vault/categoryStyles";

export interface DayTimelineExtraProps {
  dropIndicatorIndex?: number | null;
  isDraggingFromVault?: boolean;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  onHoverBlock?: (blockId: string | null) => void;
  onFocusBlockOnMap?: (blockId: string) => void;
  onOpenIngest?: () => void;
}

function computeOverlaps(items: TimelineItemWithBlock[]): TimeOverlap[] {
  const overlaps: TimeOverlap[] = [];
  for (let i = 0; i < items.length - 1; i++) {
    const a = items[i];
    const b = items[i + 1];
    const aStart = parseTimeToMinutes(a.start_time);
    const bStart = parseTimeToMinutes(b.start_time);
    if (aStart === null || bStart === null) continue;
    const aEnd = aStart + a.duration_min;
    if (aEnd > bStart) {
      overlaps.push({
        itemAId: a.id,
        itemBId: b.id,
        overlapMinutes: aEnd - bStart,
      });
    }
  }
  return overlaps;
}

export function DayTimelineDragOverlay({
  activeVaultBlock,
  activeTimelineItem,
}: {
  activeVaultBlock?: PlaceBlock | null;
  activeTimelineItem?: TimelineItemWithBlock | null;
}) {
  const block = activeTimelineItem?.block ?? activeVaultBlock;
  if (!block) return null;
  const cat = CATEGORY_META[block.category] ?? CATEGORY_META.other;

  return (
    <div className="w-80 rounded-2xl border border-[#C96442] bg-[#FFFFFF] p-3.5 shadow-[0_12px_32px_rgba(31,30,28,0.16),0_2px_6px_rgba(31,30,28,0.08)] rotate-[0.8deg] cursor-grabbing">
      <div className="flex items-start gap-2">
        <GripVertical
          className="mt-0.5 h-4 w-4 shrink-0 text-[#C96442]"
          strokeWidth={1.5}
        />
        <div className="min-w-0 flex-1 space-y-1">
          <p className="truncate text-sm font-semibold text-[#1F1E1C]">
            {block.title}
          </p>
          <div className="flex items-center gap-1.5">
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${cat.bg} ${cat.text}`}
            >
              {cat.label}
            </span>
            <span className="font-tabular text-[11px] text-[#8C887E]">
              {formatDuration(
                activeTimelineItem?.duration_min ?? block.estimated_duration_min
              )}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function DayTimeline({
  trip,
  day,
  readOnly = false,
  onUpdateDayTitle,
  onAutoCascadeTimes,
  onUpdateItem,
  onRemoveFromDay,
  onMoveToDay,
  onEditBlock,
  onUpdateTransit,
  onReestimateTransit,
  dropIndicatorIndex = null,
  isDraggingFromVault = false,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  onHoverBlock,
  onFocusBlockOnMap,
  onOpenIngest,
  photosByBlockId,
  onSplitBlockCost,
  onSplitTransitCost,
  onOpenPhotoGallery,
  onQuickUploadPhoto,
}: DayTimelineStudioProps & DayTimelineExtraProps) {
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(day.title);
  const dayKey = `${day.id}:${day.title}`;
  const [prevDayKey, setPrevDayKey] = useState(dayKey);

  if (dayKey !== prevDayKey) {
    setPrevDayKey(dayKey);
    setTitleDraft(day.title);
    setEditingTitle(false);
  }

  const { setNodeRef: setDropzoneRef, isOver: isOverDropzone } = useDroppable({
    id: `day-dropzone:${day.id}`,
    data: { type: "day-dropzone", dayId: day.id },
    disabled: Boolean(readOnly),
  });

  const sortedItems = useMemo(
    () =>
      [...day.items].sort((a, b) =>
        a.sort_key < b.sort_key ? -1 : a.sort_key > b.sort_key ? 1 : 0
      ),
    [day.items]
  );

  const overlaps = useMemo(() => computeOverlaps(sortedItems), [sortedItems]);

  const overlapByItemId = useMemo(() => {
    const map = new Map<string, number>();
    for (const ov of overlaps) {
      map.set(
        ov.itemAId,
        Math.max(map.get(ov.itemAId) ?? 0, ov.overlapMinutes)
      );
      map.set(
        ov.itemBId,
        Math.max(map.get(ov.itemBId) ?? 0, ov.overlapMinutes)
      );
    }
    return map;
  }, [overlaps]);

  const segmentMap = useMemo(() => {
    const map = new Map<string, TransitSegment>();
    for (const seg of day.transit_segments) {
      map.set(`${seg.from_item_id}::${seg.to_item_id}`, seg);
    }
    return map;
  }, [day.transit_segments]);

  const availableOtherDays = useMemo(() => {
    const list: Array<{ id: string; title: string; day_number: number }> = [];
    for (const dest of trip.destinations) {
      for (const d of dest.days) {
        if (d.id !== day.id) {
          list.push({
            id: d.id,
            title: d.title,
            day_number: d.day_number,
          });
        }
      }
    }
    return list;
  }, [trip.destinations, day.id]);

  // Day summary stats (stops, total distance, currency totals)
  const dayStats = useMemo(() => {
    const totals = new Map<string, number>();
    for (const item of sortedItems) {
      const amt = item.block.cost_amount;
      if (amt !== null && amt > 0) {
        const cur = (item.block.cost_currency || trip.default_currency).toUpperCase();
        totals.set(cur, (totals.get(cur) ?? 0) + amt);
      }
    }
    let totalDistanceM = 0;
    for (let i = 0; i < sortedItems.length - 1; i++) {
      const seg = segmentMap.get(
        `${sortedItems[i].id}::${sortedItems[i + 1].id}`
      );
      if (seg?.distance_m) totalDistanceM += seg.distance_m;
      if (seg?.cost_amount && seg.cost_amount > 0) {
        const cur = (seg.cost_currency || trip.default_currency).toUpperCase();
        totals.set(cur, (totals.get(cur) ?? 0) + seg.cost_amount);
      }
    }
    const costStrings = Array.from(totals.entries()).map(([cur, amt]) =>
      formatCurrency(amt, cur)
    );
    return {
      stopCount: sortedItems.length,
      distanceKm: totalDistanceM > 0 ? (totalDistanceM / 1000).toFixed(1) : null,
      costLabel: costStrings.join(" + ") || null,
    };
  }, [sortedItems, segmentMap, trip.default_currency]);

  const commitTitle = () => {
    setEditingTitle(false);
    const trimmed = titleDraft.trim();
    if (trimmed && trimmed !== day.title) {
      onUpdateDayTitle?.(day.id, trimmed);
    } else {
      setTitleDraft(day.title);
    }
  };

  return (
    <section
      aria-label={`Day ${day.day_number} Timeline Studio`}
      className="flex flex-col space-y-5"
    >
      {/* Top Studio Header */}
      <header className="rounded-2xl border border-[#E8E4DA] bg-[#FFFFFF] p-4 sm:p-5 shadow-[0_1px_2px_rgba(31,30,28,0.04)]">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#8C887E]">
              <span className="font-tabular font-semibold uppercase tracking-wider text-[#C96442]">
                Day {day.day_number}
              </span>
              {day.date && (
                <>
                  <span>·</span>
                  <span className="font-tabular">{day.date}</span>
                </>
              )}
              <span>·</span>
              <span className="font-tabular">
                {dayStats.stopCount}{" "}
                {dayStats.stopCount === 1 ? "stop" : "stops"}
              </span>
              {dayStats.distanceKm && (
                <>
                  <span>·</span>
                  <span className="font-tabular">{dayStats.distanceKm} km</span>
                </>
              )}
              {dayStats.costLabel && (
                <>
                  <span>·</span>
                  <span className="font-tabular font-medium text-[#1F1E1C]">
                    {dayStats.costLabel}
                  </span>
                </>
              )}
            </div>

            {!readOnly && editingTitle ? (
              <input
                type="text"
                autoFocus
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                onBlur={commitTitle}
                onKeyDown={(e) => {
                  if (e.key === "Enter") commitTitle();
                  if (e.key === "Escape") {
                    setTitleDraft(day.title);
                    setEditingTitle(false);
                  }
                }}
                className="font-editorial w-full rounded-xl border border-[#C96442] bg-[#FAF9F5] px-2.5 py-1 text-2xl font-medium text-[#1F1E1C] focus:outline-none"
              />
            ) : (
              <h2
                onClick={() => !readOnly && setEditingTitle(true)}
                title={readOnly ? undefined : "Click to rename day"}
                className={`font-editorial text-2xl font-medium tracking-tight text-[#1F1E1C] ${
                  readOnly
                    ? ""
                    : "cursor-text rounded-lg px-1 -mx-1 hover:bg-[#FAF9F5]"
                }`}
              >
                {day.title}
              </h2>
            )}
          </div>

          {/* Studio Toolbar */}
          {!readOnly && (
            <div className="flex flex-wrap items-center gap-1.5 no-print">
              {(onUndo || onRedo) && (
                <div className="inline-flex items-center rounded-full border border-[#DDD8CC] bg-[#FAF9F5] p-0.5">
                  <button
                    type="button"
                    disabled={!canUndo}
                    onClick={onUndo}
                    title="Undo (⌘Z)"
                    aria-label="Undo"
                    className="rounded-full p-1.5 text-[#5C5952] transition-colors hover:bg-[#EFECE3] hover:text-[#1F1E1C] disabled:opacity-35"
                  >
                    <Undo2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </button>
                  <button
                    type="button"
                    disabled={!canRedo}
                    onClick={onRedo}
                    title="Redo (⇧⌘Z)"
                    aria-label="Redo"
                    className="rounded-full p-1.5 text-[#5C5952] transition-colors hover:bg-[#EFECE3] hover:text-[#1F1E1C] disabled:opacity-35"
                  >
                    <Redo2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </button>
                </div>
              )}

              {onAutoCascadeTimes && sortedItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => onAutoCascadeTimes(day.id)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD8CC] bg-[#FAF9F5] px-3 py-1.5 text-xs font-medium text-[#1F1E1C] transition-colors hover:border-[#C96442]/60 hover:bg-[#F9EAE4] hover:text-[#C96442]"
                >
                  <Wand2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Auto-cascade times
                </button>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Chronological Timeline Body */}
      <div
        ref={setDropzoneRef}
        className={`relative rounded-2xl transition-colors ${
          isDraggingFromVault && isOverDropzone
            ? "bg-[#F9EAE4]/35 ring-2 ring-[#C96442]/40 ring-offset-4 ring-offset-[#FAF9F5]"
            : ""
        }`}
      >
        {sortedItems.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-[#DDD8CC] bg-[#FFFFFF] px-6 py-12 text-center space-y-3">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#F9EAE4] text-[#C96442]">
              <Clock className="h-5 w-5" strokeWidth={1.5} />
            </div>
            <div className="space-y-1">
              <p className="font-editorial text-lg font-medium text-[#1F1E1C]">
                This day is a blank canvas
              </p>
              <p className="mx-auto max-w-sm text-xs text-[#8C887E]">
                Drag any place from the Place Vault on the right, or press{" "}
                <span className="font-tabular rounded border border-[#DDD8CC] bg-[#FAF9F5] px-1 py-0.5 text-[#5C5952]">
                  ⌘K
                </span>{" "}
                to ingest a Google Maps link, Reel, or search by name.
              </p>
            </div>
            {!readOnly && onOpenIngest && (
              <button
                type="button"
                onClick={onOpenIngest}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#C96442] px-4 py-2 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#B55434]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Add First Place
              </button>
            )}
          </div>
        ) : (
          <div className="flex items-start gap-2 sm:gap-3">
            <TimeGutter items={sortedItems} overlaps={overlaps} />

            <div className="min-w-0 flex-1">
              <SortableContext
                items={sortedItems.map((it) => it.id)}
                strategy={verticalListSortingStrategy}
              >
                {sortedItems.map((item, idx) => {
                  const nextItem = sortedItems[idx + 1];
                  const seg = nextItem
                    ? segmentMap.get(`${item.id}::${nextItem.id}`) ?? {
                        id: `pending-${item.id}-${nextItem.id}`,
                        trip_id: trip.id,
                        day_id: day.id,
                        from_item_id: item.id,
                        to_item_id: nextItem.id,
                        mode: "walk" as const,
                        duration_min: null,
                        distance_m: null,
                        line_name: null,
                        cost_amount: null,
                        cost_currency: trip.default_currency,
                        notes: null,
                        route_geojson: null,
                        is_manual_override: false,
                      }
                    : null;

                  return (
                    <div key={item.id}>
                      {isDraggingFromVault && dropIndicatorIndex === idx && (
                        <div className="my-2 flex items-center gap-2">
                          <span className="h-2 w-2 rounded-full bg-[#C96442]" />
                          <div className="h-0.5 flex-1 rounded-full bg-[#C96442]" />
                        </div>
                      )}

                      <TimelineBlockCard
                        item={item}
                        index={idx}
                        overlapMinutes={overlapByItemId.get(item.id) ?? 0}
                        readOnly={readOnly}
                        availableDays={availableOtherDays}
                        onHoverChange={onHoverBlock}
                        onFocusOnMap={onFocusBlockOnMap}
                        onUpdateItem={onUpdateItem}
                        onReturnToVault={onRemoveFromDay}
                        onMoveToDay={onMoveToDay}
                        onEditBlock={onEditBlock}
                        photos={photosByBlockId?.[item.block.id] ?? []}
                        onSplitCost={onSplitBlockCost}
                        onOpenPhotoGallery={onOpenPhotoGallery}
                        onQuickUploadPhoto={onQuickUploadPhoto}
                      />

                      {nextItem && seg && (
                        <TransitConnector
                          segment={seg}
                          fromBlock={item.block}
                          toBlock={nextItem.block}
                          readOnly={
                            readOnly || seg.id.startsWith("pending-")
                          }
                          onUpdateSegment={onUpdateTransit}
                          onReestimate={
                            onReestimateTransit
                              ? async (s) => {
                                  await onReestimateTransit(s);
                                }
                              : undefined
                          }
                          onSplitCost={onSplitTransitCost}
                        />
                      )}
                    </div>
                  );
                })}

                {isDraggingFromVault &&
                  dropIndicatorIndex === sortedItems.length && (
                    <div className="my-2 flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-[#C96442]" />
                      <div className="h-0.5 flex-1 rounded-full bg-[#C96442]" />
                    </div>
                  )}
              </SortableContext>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
