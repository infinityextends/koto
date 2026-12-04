"use client";

import { useMemo, useState } from "react";
import { useDraggable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import {
  Clock,
  Edit3,
  GripVertical,
  Link2,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  PLACE_CATEGORIES,
  type PlaceBlock,
  type PlaceCategory,
} from "@/types/domain";
import type { PlaceVaultDrawerProps } from "@/types/contracts";
import {
  CATEGORY_META,
  formatCurrency,
  formatDuration,
} from "./categoryStyles";

interface DraggableVaultCardProps {
  block: PlaceBlock;
  isScheduled: boolean;
  cityName?: string;
  readOnly?: boolean;
  onAddToActiveDay?: (block: PlaceBlock) => void;
  onEditBlock?: (block: PlaceBlock) => void;
  onDeleteBlock?: (blockId: string) => void;
}

function DraggableVaultCard({
  block,
  isScheduled,
  cityName,
  readOnly,
  onAddToActiveDay,
  onEditBlock,
  onDeleteBlock,
}: DraggableVaultCardProps) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({
      id: `vault:${block.id}`,
      data: {
        type: "vault-block",
        block,
      },
      disabled: Boolean(readOnly),
    });

  const style = transform
    ? {
        transform: CSS.Translate.toString(transform),
      }
    : undefined;

  const cat = CATEGORY_META[block.category] ?? CATEGORY_META.other;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group rounded-2xl border bg-[#FFFFFF] p-3 transition-all ${
        isDragging
          ? "opacity-45 border-[#C96442] shadow-[0_12px_32px_rgba(31,30,28,0.12)]"
          : "border-[#E8E4DA] shadow-[0_1px_2px_rgba(31,30,28,0.03)] hover:border-[#DDD8CC]"
      }`}
    >
      <div className="flex items-start gap-2">
        {!readOnly && (
          <button
            type="button"
            {...listeners}
            {...attributes}
            aria-label={`Drag ${block.title} to timeline`}
            className="mt-0.5 cursor-grab touch-none rounded-md p-0.5 text-[#8C887E] hover:bg-[#EFECE3] hover:text-[#1F1E1C] active:cursor-grabbing"
          >
            <GripVertical className="h-4 w-4" strokeWidth={1.5} />
          </button>
        )}

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <h4 className="text-sm font-medium leading-snug text-[#1F1E1C] line-clamp-2">
              {block.title}
            </h4>
            {isScheduled && (
              <span className="shrink-0 rounded-full bg-[#EBF2EE] px-2 py-0.5 text-[10px] font-medium text-[#38664D]">
                Scheduled
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium ${cat.bg} ${cat.text}`}
            >
              {cat.label}
            </span>
            {cityName && (
              <span className="rounded-full bg-[#F7F5EF] px-2 py-0.5 text-[10px] text-[#5C5952] border border-[#E8E4DA]">
                {cityName}
              </span>
            )}
            <span className="inline-flex items-center gap-0.5 font-tabular text-[11px] text-[#8C887E]">
              <Clock className="h-3 w-3" strokeWidth={1.5} />
              {formatDuration(block.estimated_duration_min)}
            </span>
            {block.cost_amount !== null && block.cost_amount > 0 && (
              <span className="font-tabular text-[11px] text-[#5C5952]">
                {formatCurrency(block.cost_amount, block.cost_currency)}
              </span>
            )}
          </div>

          {block.address && (
            <p className="flex items-center gap-1 truncate text-[11px] text-[#8C887E]">
              <MapPin className="h-3 w-3 shrink-0" strokeWidth={1.5} />
              <span className="truncate">{block.address}</span>
            </p>
          )}

          {(block.source_links?.length ?? 0) > 0 && (
            <p className="flex items-center gap-1 text-[11px] text-[#5C5952]">
              <Link2 className="h-3 w-3 shrink-0 text-[#C96442]" strokeWidth={1.5} />
              <span>
                {block.source_links.length}{" "}
                {block.source_links.length === 1 ? "source" : "sources"}
              </span>
            </p>
          )}

          {!readOnly && (
            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-1">
                {onEditBlock && (
                  <button
                    type="button"
                    onClick={() => onEditBlock(block)}
                    className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] text-[#5C5952] hover:bg-[#EFECE3] hover:text-[#1F1E1C]"
                  >
                    <Edit3 className="h-3 w-3" strokeWidth={1.5} />
                    Edit
                  </button>
                )}
                {onDeleteBlock && (
                  <button
                    type="button"
                    onClick={() => onDeleteBlock(block.id)}
                    aria-label={`Delete ${block.title}`}
                    className="inline-flex items-center rounded-full p-1 text-[#8C887E] hover:bg-[#FDF0E6] hover:text-[#A34E24]"
                  >
                    <Trash2 className="h-3 w-3" strokeWidth={1.5} />
                  </button>
                )}
              </div>

              {onAddToActiveDay && (
                <button
                  type="button"
                  onClick={() => onAddToActiveDay(block)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#DDD8CC] bg-[#FAF9F5] px-2.5 py-1 text-[11px] font-medium text-[#1F1E1C] transition-colors hover:border-[#C96442] hover:bg-[#F9EAE4] hover:text-[#C96442]"
                >
                  <Plus className="h-3 w-3" strokeWidth={1.75} />
                  Add to Day
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function PlaceVaultDrawer({
  destinations,
  blocks,
  scheduledBlockIds,
  activeDestinationId,
  readOnly = false,
  onAddToActiveDay,
  onEditBlock,
  onDeleteBlock,
  onOpenIngest,
}: PlaceVaultDrawerProps) {
  const [cityFilter, setCityFilter] = useState<string>(
    activeDestinationId ?? "all"
  );
  const [categoryFilter, setCategoryFilter] = useState<"all" | PlaceCategory>(
    "all"
  );
  const [tagFilter, setTagFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [unscheduledOnly, setUnscheduledOnly] = useState(false);

  const destinationMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const d of destinations) {
      map.set(d.id, d.name);
    }
    return map;
  }, [destinations]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const b of blocks) {
      for (const t of b.tags ?? []) {
        if (t.trim()) set.add(t.trim());
      }
    }
    return Array.from(set).sort();
  }, [blocks]);

  const filteredBlocks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return blocks.filter((b) => {
      if (cityFilter === "inbox" && b.destination_id !== null) return false;
      if (
        cityFilter !== "all" &&
        cityFilter !== "inbox" &&
        b.destination_id !== cityFilter
      ) {
        return false;
      }
      if (categoryFilter !== "all" && b.category !== categoryFilter) {
        return false;
      }
      if (tagFilter !== "all" && !(b.tags ?? []).includes(tagFilter)) {
        return false;
      }
      if (unscheduledOnly && scheduledBlockIds.has(b.id)) {
        return false;
      }
      if (q) {
        const haystack = [
          b.title,
          b.address ?? "",
          b.notes ?? "",
          ...(b.tags ?? []),
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [
    blocks,
    cityFilter,
    categoryFilter,
    tagFilter,
    unscheduledOnly,
    scheduledBlockIds,
    search,
  ]);

  return (
    <div className="flex h-full flex-col bg-[#F7F5EF]">
      {/* Header */}
      <div className="border-b border-[#E8E4DA] bg-[#FAF9F5] px-4 py-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-editorial text-base font-medium text-[#1F1E1C]">
              Place Vault
            </h3>
            <p className="text-[11px] text-[#8C887E]">
              Drag ideas onto any day or click + Add
            </p>
          </div>
          {!readOnly && onOpenIngest && (
            <button
              type="button"
              onClick={onOpenIngest}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[#C96442] px-3 py-1.5 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#B55434]"
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
              Quick Ingest
            </button>
          )}
        </div>

        {/* Search */}
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#8C887E]"
            strokeWidth={1.5}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter saved places, tags, notes..."
            className="w-full rounded-xl border border-[#DDD8CC] bg-[#FFFFFF] pl-8 pr-3 py-1.5 text-xs text-[#1F1E1C] placeholder:text-[#8C887E] focus:border-[#C96442] focus:outline-none"
          />
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-1.5">
          <select
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            aria-label="Filter by city"
            className="rounded-full border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1 text-[11px] text-[#1F1E1C] focus:border-[#C96442] focus:outline-none"
          >
            <option value="all">All Cities ({blocks.length})</option>
            <option value="inbox">Trip Inbox</option>
            {destinations.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as "all" | PlaceCategory)
            }
            aria-label="Filter by category"
            className="rounded-full border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1 text-[11px] text-[#1F1E1C] focus:border-[#C96442] focus:outline-none"
          >
            <option value="all">All Types</option>
            {PLACE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_META[c].label}
              </option>
            ))}
          </select>

          {allTags.length > 0 && (
            <select
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
              aria-label="Filter by tag"
              className="rounded-full border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1 text-[11px] text-[#1F1E1C] focus:border-[#C96442] focus:outline-none"
            >
              <option value="all">All Tags</option>
              {allTags.map((t) => (
                <option key={t} value={t}>
                  #{t}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => setUnscheduledOnly((v) => !v)}
            className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
              unscheduledOnly
                ? "border-[#C96442] bg-[#F9EAE4] text-[#C96442]"
                : "border-[#DDD8CC] bg-[#FFFFFF] text-[#5C5952] hover:bg-[#EFECE3]"
            }`}
          >
            Unscheduled
          </button>
        </div>
      </div>

      {/* Cards list */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {filteredBlocks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#DDD8CC] bg-[#FAF9F5] p-6 text-center space-y-2">
            <p className="text-xs font-medium text-[#5C5952]">
              No matching places in the vault
            </p>
            <p className="text-[11px] text-[#8C887E]">
              Use ⌘K Quick Ingest to paste a Google Maps link, Reel, or search
              by name.
            </p>
          </div>
        ) : (
          filteredBlocks.map((block) => (
            <DraggableVaultCard
              key={block.id}
              block={block}
              isScheduled={scheduledBlockIds.has(block.id)}
              cityName={
                block.destination_id
                  ? destinationMap.get(block.destination_id)
                  : undefined
              }
              readOnly={readOnly}
              onAddToActiveDay={onAddToActiveDay}
              onEditBlock={onEditBlock}
              onDeleteBlock={onDeleteBlock}
            />
          ))
        )}
      </div>
    </div>
  );
}
