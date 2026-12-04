import { describe, expect, it } from "vitest";
import {
  cascadeScheduleTimes,
  detectTimeOverlaps,
  generateInitialSortKeys,
  generateSortKeyBetween,
  reconcileTransitSegments,
  sortBySortKey,
} from "@/lib/domain/timelineEngine";
import type {
  PlaceBlock,
  TimelineItemWithBlock,
  TransitSegment,
} from "@/types/domain";

function makeBlock(id: string, title: string): PlaceBlock {
  return {
    id,
    trip_id: "trip-1",
    destination_id: "dest-1",
    title,
    category: "sightseeing",
    address: null,
    lat: 35.6764,
    lng: 139.6993,
    google_maps_url: null,
    cover_image_url: null,
    estimated_duration_min: 60,
    cost_amount: null,
    cost_currency: "JPY",
    opening_hours: null,
    booking_status: "none",
    booking_url: null,
    booking_ref: null,
    source_links: [],
    tags: [],
    notes: null,
    created_by: "user-1",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  };
}

function makeItem(
  id: string,
  sortKey: string,
  startTime: string | null,
  durationMin = 60
): TimelineItemWithBlock {
  return {
    id,
    trip_id: "trip-1",
    day_id: "day-1",
    block_id: `block-${id}`,
    sort_key: sortKey,
    start_time: startTime,
    duration_min: durationMin,
    slot_notes: null,
    is_completed: false,
    created_at: "2026-01-01T00:00:00Z",
    block: makeBlock(`block-${id}`, `Place ${id}`),
  };
}

describe("timelineEngine", () => {
  it("generates lexicographically ordered fractional keys and inserts between them", () => {
    const keys = generateInitialSortKeys(3);
    expect(keys).toHaveLength(3);
    expect(keys[0] < keys[1]).toBe(true);
    expect(keys[1] < keys[2]).toBe(true);

    const mid = generateSortKeyBetween(keys[0], keys[1]);
    expect(keys[0] < mid && mid < keys[1]).toBe(true);

    const sorted = sortBySortKey([
      { id: "c", sort_key: keys[2] },
      { id: "mid", sort_key: mid },
      { id: "a", sort_key: keys[0] },
    ]);
    expect(sorted.map((x) => x.id)).toEqual(["a", "mid", "c"]);
  });

  it("preserves manual transit overrides for unchanged adjacencies on reorder/insert", () => {
    const keys = generateInitialSortKeys(3);
    const itemA = makeItem("item-a", keys[0], "09:00");
    const itemB = makeItem("item-b", keys[1], "10:15");
    const itemC = makeItem("item-c", keys[2], "12:00");

    const existingSegments: TransitSegment[] = [
      {
        id: "seg-ab",
        trip_id: "trip-1",
        day_id: "day-1",
        from_item_id: "item-a",
        to_item_id: "item-b",
        mode: "train",
        duration_min: 14,
        distance_m: 2600,
        line_name: "JR Yamanote Line",
        cost_amount: 170,
        cost_currency: "JPY",
        notes: "Take Exit 3B",
        route_geojson: null,
        is_manual_override: true,
      },
      {
        id: "seg-bc",
        trip_id: "trip-1",
        day_id: "day-1",
        from_item_id: "item-b",
        to_item_id: "item-c",
        mode: "walk",
        duration_min: 10,
        distance_m: 700,
        line_name: null,
        cost_amount: null,
        cost_currency: null,
        notes: null,
        route_geojson: null,
        is_manual_override: false,
      },
    ];

    // Insert itemX between B and C -> A->B is unchanged, B->C is orphaned, B->X and X->C are new
    const midBC = generateSortKeyBetween(keys[1], keys[2]);
    const itemX = makeItem("item-x", midBC, null);
    const result = reconcileTransitSegments(
      [itemA, itemB, itemX, itemC],
      existingSegments
    );

    expect(result.unchangedIds).toEqual(["seg-ab"]);
    expect(result.deletedIds).toEqual(["seg-bc"]);
    expect(result.created).toHaveLength(2);
    expect(result.segments).toHaveLength(3);
    expect(result.segments[0]).toMatchObject({
      id: "seg-ab",
      line_name: "JR Yamanote Line",
      notes: "Take Exit 3B",
      is_manual_override: true,
    });
    expect(result.segments[1]).toMatchObject({
      from_item_id: "item-b",
      to_item_id: "item-x",
      mode: "walk",
    });
    expect(result.segments[2]).toMatchObject({
      from_item_id: "item-x",
      to_item_id: "item-c",
      mode: "walk",
    });
  });

  it("cascades schedule times across items and transit durations", () => {
    const keys = generateInitialSortKeys(3);
    const items = [
      makeItem("a", keys[0], "09:00", 75),
      makeItem("b", keys[1], null, 45),
      makeItem("c", keys[2], null, 60),
    ];
    const segments: TransitSegment[] = [
      {
        id: "s1",
        trip_id: "trip-1",
        day_id: "day-1",
        from_item_id: "a",
        to_item_id: "b",
        mode: "walk",
        duration_min: 15,
        distance_m: 1000,
        line_name: null,
        cost_amount: null,
        cost_currency: null,
        notes: null,
        route_geojson: null,
        is_manual_override: false,
      },
      {
        id: "s2",
        trip_id: "trip-1",
        day_id: "day-1",
        from_item_id: "b",
        to_item_id: "c",
        mode: "metro",
        duration_min: 20,
        distance_m: 3500,
        line_name: "Ginza Line",
        cost_amount: 210,
        cost_currency: "JPY",
        notes: null,
        route_geojson: null,
        is_manual_override: true,
      },
    ];

    const cascaded = cascadeScheduleTimes(items, segments);
    expect(cascaded.map((i) => i.start_time)).toEqual(["09:00", "10:30", "11:35"]);
  });

  it("detects overlapping time slots accurately", () => {
    const keys = generateInitialSortKeys(3);
    const items = [
      makeItem("a", keys[0], "09:00", 90), // 09:00 - 10:30
      makeItem("b", keys[1], "10:00", 60), // 10:00 - 11:00 (30m overlap with a)
      makeItem("c", keys[2], "11:00", 45), // 11:00 - 11:45 (no overlap)
    ];

    const overlaps = detectTimeOverlaps(items);
    expect(overlaps).toEqual([
      { itemAId: "a", itemBId: "b", overlapMinutes: 30 },
    ]);
  });
});
