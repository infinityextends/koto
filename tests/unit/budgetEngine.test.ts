import { describe, expect, it } from "vitest";
import { computeTripBudget } from "@/lib/domain/budgetEngine";
import type { PlaceBlock, TripWithTree } from "@/types/domain";

function makeBlock(
  id: string,
  costAmount: number | null,
  costCurrency: string
): PlaceBlock {
  return {
    id,
    trip_id: "trip-1",
    destination_id: "dest-tokyo",
    title: `Place ${id}`,
    category: "food",
    address: null,
    lat: null,
    lng: null,
    google_maps_url: null,
    cover_image_url: null,
    estimated_duration_min: 60,
    cost_amount: costAmount,
    cost_currency: costCurrency,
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

describe("budgetEngine", () => {
  it("rolls up multi-currency block costs and transit fares from Day -> City -> Trip", () => {
    const b1 = makeBlock("b1", 1200, "JPY");
    const b2 = makeBlock("b2", 25, "USD");
    const b3 = makeBlock("b3", 1800, "JPY");

    const trip: TripWithTree = {
      id: "trip-1",
      owner_id: "user-1",
      title: "Japan",
      subtitle: null,
      country_code: "JP",
      cover_emoji: "🍁",
      cover_color: "#F9EAE4",
      start_date: null,
      end_date: null,
      default_currency: "JPY",
      is_archived: false,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
      place_blocks: [b1, b2, b3],
      destinations: [
        {
          id: "dest-tokyo",
          trip_id: "trip-1",
          name: "Tokyo",
          region: "Kanto",
          notes: null,
          start_date: null,
          end_date: null,
          center_lat: null,
          center_lng: null,
          arrival_transit_summary: null,
          sort_key: "a0",
          created_at: "2026-01-01T00:00:00Z",
          days: [
            {
              id: "day-1",
              trip_id: "trip-1",
              destination_id: "dest-tokyo",
              day_number: 1,
              date: null,
              title: "Day 1",
              summary_notes: null,
              sort_key: "a0",
              created_at: "2026-01-01T00:00:00Z",
              items: [
                {
                  id: "i1",
                  trip_id: "trip-1",
                  day_id: "day-1",
                  block_id: b1.id,
                  sort_key: "a0",
                  start_time: "09:00",
                  duration_min: 60,
                  slot_notes: null,
                  is_completed: false,
                  created_at: "2026-01-01T00:00:00Z",
                  block: b1,
                },
                {
                  id: "i2",
                  trip_id: "trip-1",
                  day_id: "day-1",
                  block_id: b2.id,
                  sort_key: "a1",
                  start_time: "11:00",
                  duration_min: 60,
                  slot_notes: null,
                  is_completed: false,
                  created_at: "2026-01-01T00:00:00Z",
                  block: b2,
                },
              ],
              transit_segments: [
                {
                  id: "s1",
                  trip_id: "trip-1",
                  day_id: "day-1",
                  from_item_id: "i1",
                  to_item_id: "i2",
                  mode: "train",
                  duration_min: 14,
                  distance_m: 2600,
                  line_name: "JR Yamanote",
                  cost_amount: 170,
                  cost_currency: "JPY",
                  notes: null,
                  route_geojson: null,
                  is_manual_override: true,
                },
              ],
            },
          ],
        },
        {
          id: "dest-kyoto",
          trip_id: "trip-1",
          name: "Kyoto",
          region: "Kansai",
          notes: null,
          start_date: null,
          end_date: null,
          center_lat: null,
          center_lng: null,
          arrival_transit_summary: null,
          sort_key: "a1",
          created_at: "2026-01-01T00:00:00Z",
          days: [
            {
              id: "day-2",
              trip_id: "trip-1",
              destination_id: "dest-kyoto",
              day_number: 2,
              date: null,
              title: "Day 2",
              summary_notes: null,
              sort_key: "a0",
              created_at: "2026-01-01T00:00:00Z",
              items: [
                {
                  id: "i3",
                  trip_id: "trip-1",
                  day_id: "day-2",
                  block_id: b3.id,
                  sort_key: "a0",
                  start_time: "09:00",
                  duration_min: 60,
                  slot_notes: null,
                  is_completed: false,
                  created_at: "2026-01-01T00:00:00Z",
                  block: b3,
                },
              ],
              transit_segments: [],
            },
          ],
        },
      ],
    };

    const summary = computeTripBudget(trip);

    expect(summary.by_day["day-1"]).toEqual([
      { currency: "JPY", amount: 1370 },
      { currency: "USD", amount: 25 },
    ]);
    expect(summary.by_day["day-2"]).toEqual([{ currency: "JPY", amount: 1800 }]);
    expect(summary.by_destination["dest-tokyo"]).toEqual([
      { currency: "JPY", amount: 1370 },
      { currency: "USD", amount: 25 },
    ]);
    expect(summary.blocks_total_by_currency).toEqual([
      { currency: "JPY", amount: 3000 },
      { currency: "USD", amount: 25 },
    ]);
    expect(summary.transit_total_by_currency).toEqual([
      { currency: "JPY", amount: 170 },
    ]);
    expect(summary.by_currency).toEqual([
      { currency: "JPY", amount: 3170 },
      { currency: "USD", amount: 25 },
    ]);
  });
});
