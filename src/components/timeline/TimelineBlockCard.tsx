"use client";

import { useEffect, useRef, useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArchiveRestore,
  CalendarArrowUp,
  CheckCircle2,
  ChevronDown,
  Clock,
  Edit3,
  ExternalLink,
  GripVertical,
  Link2,
  MapPin,
  MoreHorizontal,
  Receipt,
  Ticket,
} from "lucide-react";
import type { TimelineBlockCardProps } from "@/types/contracts";
import { PlacePhotoStrip } from "@/components/photos/PlacePhotoStrip";
import { SourceLinksList } from "@/components/vault/SourceLinksList";
import {
  BOOKING_META,
  CATEGORY_META,
  formatCurrency,
  formatDuration,
} from "@/components/vault/categoryStyles";

export function TimelineBlockCard({
  item,
  index,
  overlapMinutes = 0,
  readOnly = false,
  availableDays = [],
  onHoverChange,
  onFocusOnMap,
  onUpdateItem,
  onReturnToVault,
  onMoveToDay,
  onEditBlock,
  photos = [],
  onSplitCost,
  onOpenPhotoGallery,
  onQuickUploadPhoto,
}: TimelineBlockCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: item.id,
    data: {
      type: "timeline-item",
      item,
      index,
    },
    disabled: Boolean(readOnly),
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const [expanded, setExpanded] = useState(false);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const [editingTime, setEditingTime] = useState(false);
  const [timeDraft, setTimeDraft] = useState(
    item.start_time ? item.start_time.slice(0, 5) : ""
  );
  const [editingDuration, setEditingDuration] = useState(false);
  const [durationDraft, setDurationDraft] = useState(String(item.duration_min));

  const menuRef = useRef<HTMLDivElement>(null);
  const sourcesRef = useRef<HTMLDivElement>(null);

  const itemTimingKey = `${item.start_time ?? ""}:${item.duration_min}`;
  const [prevTimingKey, setPrevTimingKey] = useState(itemTimingKey);
  if (itemTimingKey !== prevTimingKey) {
    setPrevTimingKey(itemTimingKey);
    setTimeDraft(item.start_time ? item.start_time.slice(0, 5) : "");
    setDurationDraft(String(item.duration_min));
  }

  useEffect(() => {
    if (!menuOpen && !sourcesOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
      if (
        sourcesRef.current &&
        !sourcesRef.current.contains(e.target as Node)
      ) {
        setSourcesOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [menuOpen, sourcesOpen]);

  const block = item.block;
  const cat = CATEGORY_META[block.category] ?? CATEGORY_META.other;
  const booking = BOOKING_META[block.booking_status] ?? BOOKING_META.none;
  const sourceCount = block.source_links?.length ?? 0;

  const commitTime = () => {
    setEditingTime(false);
    const trimmed = timeDraft.trim();
    const nextVal = trimmed ? trimmed : null;
    if (nextVal !== (item.start_time ? item.start_time.slice(0, 5) : null)) {
      onUpdateItem?.(item.id, { start_time: nextVal });
    }
  };

  const commitDuration = () => {
    setEditingDuration(false);
    const parsed = Number.parseInt(durationDraft, 10);
    if (!Number.isNaN(parsed)) {
      const clamped = Math.max(5, Math.min(1440, parsed));
      if (clamped !== item.duration_min) {
        onUpdateItem?.(item.id, { duration_min: clamped });
      }
    }
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      onMouseEnter={() => onHoverChange?.(block.id)}
      onMouseLeave={() => onHoverChange?.(null)}
      className={`group relative rounded-2xl border bg-[#FFFFFF] transition-all print-break-inside-avoid ${
        isDragging
          ? "opacity-40 border-[#C96442] shadow-[0_12px_32px_rgba(31,30,28,0.12)]"
          : overlapMinutes > 0
            ? "border-[#EAD7B7] shadow-[0_1px_2px_rgba(31,30,28,0.04),0_4px_12px_rgba(31,30,28,0.03)]"
            : "border-[#E8E4DA] shadow-[0_1px_2px_rgba(31,30,28,0.04),0_4px_12px_rgba(31,30,28,0.03)] hover:border-[#DDD8CC]"
      } ${item.is_completed ? "opacity-75" : ""}`}
    >
      <div className="p-3 sm:p-4">
        <div className="flex items-start gap-2 sm:gap-2.5">
          {/* Drag Handle */}
          {!readOnly && (
            <button
              type="button"
              {...listeners}
              {...attributes}
              aria-label={`Reorder ${block.title}`}
              className="mt-1 cursor-grab touch-none rounded-lg p-1 text-[#8C887E] transition-colors hover:bg-[#EFECE3] hover:text-[#1F1E1C] active:cursor-grabbing"
            >
              <GripVertical className="h-4 w-4" strokeWidth={1.5} />
            </button>
          )}

          {/* Numbered Stop Pin */}
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#C96442] font-tabular text-xs font-semibold text-[#FFFFFF]">
            {index + 1}
          </span>

          {/* Main Content */}
          <div className="min-w-0 flex-1 space-y-2">
            {/* Title Row */}
            <div className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:justify-between sm:gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h4
                    className={`text-base font-semibold leading-snug text-[#1F1E1C] ${
                      item.is_completed ? "line-through text-[#8C887E]" : ""
                    }`}
                  >
                    {block.title}
                  </h4>

                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${cat.bg} ${cat.text}`}
                  >
                    {cat.label}
                  </span>

                  {block.booking_status !== "none" && (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${booking.bg} ${booking.text} ${booking.border}`}
                    >
                      <Ticket className="h-3 w-3" strokeWidth={1.5} />
                      {booking.label}
                    </span>
                  )}

                  {overlapMinutes > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#EAD7B7] bg-[#FDF5E6] px-2 py-0.5 font-tabular text-[11px] font-medium text-[#94621D]">
                      <AlertTriangle className="h-3 w-3" strokeWidth={1.5} />
                      Overlaps {overlapMinutes}m
                    </span>
                  )}
                </div>
              </div>

              {/* Right Quick Actions */}
              <div className="flex flex-wrap shrink-0 items-center gap-1">
                {!readOnly && onUpdateItem && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateItem(item.id, {
                        is_completed: !item.is_completed,
                      })
                    }
                    aria-label={
                      item.is_completed
                        ? "Mark as not visited"
                        : "Mark as visited"
                    }
                    title={
                      item.is_completed
                        ? "Marked visited"
                        : "Mark visited"
                    }
                    className={`rounded-full p-1.5 transition-colors ${
                      item.is_completed
                        ? "bg-[#EBF2EE] text-[#38664D]"
                        : "text-[#8C887E] hover:bg-[#EFECE3] hover:text-[#1F1E1C]"
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                )}

                {!readOnly && onSplitCost && (
                  <button
                    type="button"
                    onClick={() => onSplitCost(block)}
                    title="Split cost with trip members"
                    aria-label={`Split cost for ${block.title}`}
                    className="inline-flex items-center gap-1 rounded-full border border-[#E8E4DA] bg-[#FAF9F5] px-2 py-1 text-[11px] font-medium text-[#5C5952] transition-colors hover:border-[#C96442]/50 hover:bg-[#F9EAE4] hover:text-[#C96442]"
                  >
                    <Receipt className="h-3 w-3" strokeWidth={1.5} />
                    <span>Split</span>
                  </button>
                )}

                {onFocusOnMap &&
                  block.lat !== null &&
                  block.lng !== null && (
                    <button
                      type="button"
                      onClick={() => onFocusOnMap(block.id)}
                      title="Focus on map"
                      aria-label={`Focus ${block.title} on map`}
                      className="rounded-full p-1.5 text-[#5C5952] transition-colors hover:bg-[#F9EAE4] hover:text-[#C96442]"
                    >
                      <MapPin className="h-4 w-4" strokeWidth={1.5} />
                    </button>
                  )}

                {/* Source Links Popover */}
                {sourceCount > 0 && (
                  <div className="relative" ref={sourcesRef}>
                    <button
                      type="button"
                      onClick={() => setSourcesOpen((v) => !v)}
                      title="View source inspiration links"
                      className="inline-flex items-center gap-1 rounded-full border border-[#E8E4DA] bg-[#F7F5EF] px-2 py-1 text-[11px] font-medium text-[#5C5952] transition-colors hover:border-[#C96442]/50 hover:text-[#C96442]"
                    >
                      <Link2 className="h-3 w-3" strokeWidth={1.5} />
                      <span className="font-tabular">{sourceCount}</span>
                    </button>

                    {sourcesOpen && (
                      <div className="absolute right-0 top-9 z-30 w-80 rounded-2xl border border-[#DDD8CC] bg-[#FFFFFF] p-3 shadow-[0_14px_36px_rgba(31,30,28,0.14)]">
                        <p className="mb-2 text-xs font-semibold text-[#1F1E1C]">
                          Saved Inspiration Sources
                        </p>
                        <SourceLinksList links={block.source_links ?? []} />
                      </div>
                    )}
                  </div>
                )}

                {/* Overflow Menu: Edit, Move to Day, Return to Vault */}
                {!readOnly && (
                  <div className="relative" ref={menuRef}>
                    <button
                      type="button"
                      onClick={() => setMenuOpen((v) => !v)}
                      aria-label="Block actions"
                      className="rounded-full p-1.5 text-[#5C5952] transition-colors hover:bg-[#EFECE3] hover:text-[#1F1E1C]"
                    >
                      <MoreHorizontal className="h-4 w-4" strokeWidth={1.5} />
                    </button>

                    {menuOpen && (
                      <div className="absolute right-0 top-9 z-30 w-52 overflow-hidden rounded-2xl border border-[#DDD8CC] bg-[#FFFFFF] py-1.5 shadow-[0_14px_36px_rgba(31,30,28,0.14)]">
                        {onEditBlock && (
                          <button
                            type="button"
                            onClick={() => {
                              setMenuOpen(false);
                              onEditBlock(block);
                            }}
                            className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs text-[#1F1E1C] hover:bg-[#EFECE3]"
                          >
                            <Edit3 className="h-3.5 w-3.5 text-[#5C5952]" />
                            Edit place details
                          </button>
                        )}

                        {onMoveToDay && availableDays.length > 0 && (
                          <div className="border-t border-[#E8E4DA] my-1 pt-1">
                            <p className="px-3.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#8C887E]">
                              Move to another day
                            </p>
                            <div className="max-h-36 overflow-y-auto">
                              {availableDays.map((d) => (
                                <button
                                  key={d.id}
                                  type="button"
                                  onClick={() => {
                                    setMenuOpen(false);
                                    onMoveToDay(item.id, d.id);
                                  }}
                                  className="flex w-full items-center gap-2 px-3.5 py-1.5 text-left text-xs text-[#1F1E1C] hover:bg-[#EFECE3]"
                                >
                                  <CalendarArrowUp className="h-3.5 w-3.5 text-[#C96442]" />
                                  <span className="truncate">
                                    Day {d.day_number} · {d.title}
                                  </span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {onReturnToVault && (
                          <button
                            type="button"
                            onClick={() => {
                              setMenuOpen(false);
                              onReturnToVault(item.id);
                            }}
                            className="flex w-full items-center gap-2 border-t border-[#E8E4DA] px-3.5 py-2 text-left text-xs text-[#A34E24] hover:bg-[#FDF0E6]"
                          >
                            <ArchiveRestore className="h-3.5 w-3.5" />
                            Return to Place Vault
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Inline Utilities Bar: Start Time, Duration, Cost, Address */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[#5C5952]">
              {/* Start Time Inline Edit */}
              {!readOnly && editingTime ? (
                <input
                  type="time"
                  autoFocus
                  value={timeDraft}
                  onChange={(e) => setTimeDraft(e.target.value)}
                  onBlur={commitTime}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") commitTime();
                    if (e.key === "Escape") setEditingTime(false);
                  }}
                  className="font-tabular rounded-lg border border-[#C96442] bg-[#FAF9F5] px-1.5 py-0.5 text-xs text-[#1F1E1C] focus:outline-none"
                />
              ) : (
                <button
                  type="button"
                  disabled={readOnly}
                  onClick={() => !readOnly && setEditingTime(true)}
                  className={`inline-flex items-center gap-1 rounded-lg px-1.5 py-0.5 font-tabular text-xs ${
                    readOnly
                      ? "cursor-default"
                      : "hover:bg-[#EFECE3] hover:text-[#1F1E1C]"
                  }`}
                >
                  <Clock className="h-3 w-3 text-[#8C887E]" strokeWidth={1.5} />
                  {item.start_time ? item.start_time.slice(0, 5) : "Set time"}
                </button>
              )}

              {/* Duration Inline Edit */}
              {!readOnly && editingDuration ? (
                <div className="inline-flex items-center gap-1">
                  <input
                    type="number"
                    autoFocus
                    min={5}
                    max={1440}
                    step={5}
                    value={durationDraft}
                    onChange={(e) => setDurationDraft(e.target.value)}
                    onBlur={commitDuration}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") commitDuration();
                      if (e.key === "Escape") setEditingDuration(false);
                    }}
                    className="font-tabular w-16 rounded-lg border border-[#C96442] bg-[#FAF9F5] px-1.5 py-0.5 text-xs text-[#1F1E1C] focus:outline-none"
                  />
                  <span className="text-[11px] text-[#8C887E]">min</span>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={readOnly}
                  onClick={() => !readOnly && setEditingDuration(true)}
                  className={`rounded-lg px-1.5 py-0.5 font-tabular text-xs text-[#5C5952] ${
                    readOnly
                      ? "cursor-default"
                      : "hover:bg-[#EFECE3] hover:text-[#1F1E1C]"
                  }`}
                >
                  {formatDuration(item.duration_min)}
                </button>
              )}

              {block.cost_amount !== null && block.cost_amount > 0 && (
                <span className="font-tabular rounded-full bg-[#F7F5EF] px-2 py-0.5 text-[11px] font-medium text-[#1F1E1C] border border-[#E8E4DA]">
                  {formatCurrency(block.cost_amount, block.cost_currency)}
                </span>
              )}

              {block.address && (
                <span className="truncate max-w-[240px] text-[11px] text-[#8C887E]">
                  {block.address}
                </span>
              )}

              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                className="ml-auto inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium text-[#8C887E] transition-colors hover:bg-[#EFECE3] hover:text-[#1F1E1C]"
              >
                <span>{expanded ? "Less" : "Details"}</span>
                <ChevronDown
                  className={`h-3 w-3 transition-transform ${
                    expanded ? "rotate-180" : ""
                  }`}
                />
              </button>
            </div>
          </div>
        </div>

        {/* Expandable Details Tray */}
        <AnimatePresence initial={false}>
          {expanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ type: "spring", stiffness: 360, damping: 30 }}
              className="overflow-hidden"
            >
              <div className="mt-3 border-t border-[#E8E4DA] pt-3 pl-9 space-y-2.5 text-xs">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {block.opening_hours && (
                    <div>
                      <span className="text-[11px] text-[#8C887E]">
                        Opening hours:
                      </span>{" "}
                      <span className="text-[#1F1E1C]">
                        {block.opening_hours}
                      </span>
                    </div>
                  )}
                  {block.booking_ref && (
                    <div>
                      <span className="text-[11px] text-[#8C887E]">
                        Booking ref:
                      </span>{" "}
                      <span className="font-tabular font-medium text-[#1F1E1C]">
                        {block.booking_ref}
                      </span>
                    </div>
                  )}
                </div>

                {block.notes && (
                  <p className="whitespace-pre-line rounded-xl bg-[#F7F5EF] p-2.5 text-xs leading-relaxed text-[#5C5952]">
                    {block.notes}
                  </p>
                )}

                {item.slot_notes && (
                  <p className="rounded-xl border border-[#E8E4DA] bg-[#FAF9F5] p-2.5 text-xs italic text-[#5C5952]">
                    Slot note: {item.slot_notes}
                  </p>
                )}

                {(block.tags?.length ?? 0) > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {block.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-[#F7F5EF] px-2 py-0.5 text-[10px] text-[#5C5952] border border-[#E8E4DA]"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}

                {(photos.length > 0 || (!readOnly && onQuickUploadPhoto)) && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E8E4DA] bg-[#FAF9F5] px-3 py-2">
                    <span className="text-[11px] font-medium text-[#5C5952]">
                      Photos {photos.length > 0 ? `(${photos.length})` : ""}
                    </span>
                    <PlacePhotoStrip
                      photos={photos}
                      readOnly={readOnly}
                      onOpenGallery={onOpenPhotoGallery}
                      onQuickUpload={
                        onQuickUploadPhoto
                          ? () => onQuickUploadPhoto(block)
                          : undefined
                      }
                    />
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {block.google_maps_url && (
                    <a
                      href={block.google_maps_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#C96442] hover:underline"
                    >
                      Open in Google Maps
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  {block.booking_url && (
                    <a
                      href={block.booking_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#435585] hover:underline"
                    >
                      Booking Link
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  {!readOnly && onEditBlock && (
                    <button
                      type="button"
                      onClick={() => onEditBlock(block)}
                      className="ml-auto inline-flex items-center gap-1 rounded-full border border-[#DDD8CC] bg-[#FAF9F5] px-2.5 py-1 text-[11px] font-medium text-[#1F1E1C] hover:bg-[#EFECE3]"
                    >
                      <Edit3 className="h-3 w-3" />
                      Edit Full Details
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
