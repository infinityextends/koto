import { generateKeyBetween, generateNKeysBetween } from "fractional-indexing";
import type {
  TimeOverlap,
  TimelineItemWithBlock,
  TransitSegment,
} from "@/types/domain";

export interface ReconciledTransitResult {
  segments: TransitSegment[];
  created: TransitSegment[];
  deletedIds: string[];
  unchangedIds: string[];
}

/**
 * Generates a lexicographically sortable fractional index between two existing keys.
 */
export function generateSortKeyBetween(
  prevKey: string | null | undefined,
  nextKey: string | null | undefined
): string {
  return generateKeyBetween(prevKey ?? null, nextKey ?? null);
}

/**
 * Generates N evenly spaced fractional index keys in ascending order.
 */
export function generateInitialSortKeys(count: number): string[] {
  if (count <= 0) return [];
  return generateNKeysBetween(null, null, count);
}

/**
 * Sorts items using strict ASCII/UTF-16 code unit order required by fractional-indexing.
 * Never uses localeCompare, which can invert uppercase/lowercase ordering.
 */
export function sortBySortKey<T extends { sort_key: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    if (a.sort_key < b.sort_key) return -1;
    if (a.sort_key > b.sort_key) return 1;
    return 0;
  });
}

/**
 * Reconciles consecutive timeline items against existing transit segments.
 * Preserves custom/manual overrides, line names, notes, and cached geometry
 * for every unchanged (from_item_id, to_item_id) adjacency pair.
 */
export function reconcileTransitSegments(
  orderedItems: Array<{ id: string; trip_id: string; day_id: string }>,
  existingSegments: TransitSegment[]
): ReconciledTransitResult {
  const existingByPair = new Map<string, TransitSegment>();
  for (const seg of existingSegments) {
    existingByPair.set(`${seg.from_item_id}->${seg.to_item_id}`, seg);
  }

  const nextSegments: TransitSegment[] = [];
  const created: TransitSegment[] = [];
  const unchangedIds: string[] = [];
  const keptPairKeys = new Set<string>();

  for (let i = 0; i < orderedItems.length - 1; i++) {
    const fromItem = orderedItems[i];
    const toItem = orderedItems[i + 1];
    const pairKey = `${fromItem.id}->${toItem.id}`;
    keptPairKeys.add(pairKey);

    const existing = existingByPair.get(pairKey);
    if (existing) {
      nextSegments.push(existing);
      unchangedIds.push(existing.id);
    } else {
      const freshSegment: TransitSegment = {
        id: crypto.randomUUID(),
        trip_id: fromItem.trip_id,
        day_id: fromItem.day_id,
        from_item_id: fromItem.id,
        to_item_id: toItem.id,
        mode: "walk",
        duration_min: null,
        distance_m: null,
        line_name: null,
        cost_amount: null,
        cost_currency: null,
        notes: null,
        route_geojson: null,
        is_manual_override: false,
      };
      nextSegments.push(freshSegment);
      created.push(freshSegment);
    }
  }

  const deletedIds: string[] = [];
  for (const seg of existingSegments) {
    const pairKey = `${seg.from_item_id}->${seg.to_item_id}`;
    if (!keptPairKeys.has(pairKey)) {
      deletedIds.push(seg.id);
    }
  }

  return {
    segments: nextSegments,
    created,
    deletedIds,
    unchangedIds,
  };
}

/**
 * Parses "HH:MM" or "HH:MM:SS" into minutes since midnight. Returns null if invalid.
 */
export function parseTimeToMinutes(
  timeStr: string | null | undefined
): number | null {
  if (!timeStr) return null;
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(timeStr.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const mins = Number(match[2]);
  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(mins) ||
    hours < 0 ||
    hours > 23 ||
    mins < 0 ||
    mins > 59
  ) {
    return null;
  }
  return hours * 60 + mins;
}

/**
 * Formats minutes since midnight as "HH:MM" (wrapping cleanly within 24h).
 */
export function formatMinutesToTime(totalMinutes: number): string {
  const normalized = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const hours = Math.floor(normalized / 60);
  const mins = normalized % 60;
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

/**
 * Ripple-schedules start_time for every item in a day using each item's
 * duration_min and the connecting transit segment's duration_min.
 */
export function cascadeScheduleTimes(
  items: TimelineItemWithBlock[],
  segments: TransitSegment[],
  defaultStartTime = "09:00"
): TimelineItemWithBlock[] {
  if (items.length === 0) return [];

  const sorted = sortBySortKey(items);
  const segmentByPair = new Map<string, TransitSegment>();
  for (const seg of segments) {
    segmentByPair.set(`${seg.from_item_id}->${seg.to_item_id}`, seg);
  }

  const initialMin =
    parseTimeToMinutes(sorted[0].start_time) ??
    parseTimeToMinutes(defaultStartTime) ??
    9 * 60;

  let cursorMin = initialMin;
  return sorted.map((item, idx) => {
    if (idx > 0) {
      const prev = sorted[idx - 1];
      const seg = segmentByPair.get(`${prev.id}->${item.id}`);
      const transitMin = seg?.duration_min ?? 0;
      cursorMin += prev.duration_min + transitMin;
    }
    return {
      ...item,
      start_time: formatMinutesToTime(cursorMin),
    };
  });
}

/**
 * Detects overlapping scheduled intervals among timeline items that have a start_time.
 */
export function detectTimeOverlaps(
  items: TimelineItemWithBlock[]
): TimeOverlap[] {
  const scheduled = items
    .map((item) => {
      const start = parseTimeToMinutes(item.start_time);
      if (start === null) return null;
      return {
        id: item.id,
        start,
        end: start + Math.max(0, item.duration_min),
      };
    })
    .filter(
      (entry): entry is { id: string; start: number; end: number } =>
        entry !== null
    )
    .sort((a, b) => a.start - b.start);

  const overlaps: TimeOverlap[] = [];
  for (let i = 0; i < scheduled.length; i++) {
    for (let j = i + 1; j < scheduled.length; j++) {
      const a = scheduled[i];
      const b = scheduled[j];
      if (b.start >= a.end) break;
      const overlapMinutes = Math.min(a.end, b.end) - Math.max(a.start, b.start);
      if (overlapMinutes > 0) {
        overlaps.push({
          itemAId: a.id,
          itemBId: b.id,
          overlapMinutes,
        });
      }
    }
  }

  return overlaps;
}
