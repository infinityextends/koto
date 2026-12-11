import { computeSplits } from "./splitEngine";
import { generateInitialSortKeys } from "./timelineEngine";
import type {
  DestinationRow,
  ExpenseSplitRow,
  ItineraryDayRow,
  PlaceBlockRow,
  TimelineItemRow,
  TransitSegmentRow,
  TripExpenseRow,
  TripMemberRow,
  TripRow,
} from "@/types/database";

export interface DemoJapanTripSeed {
  trip: TripRow;
  destinations: DestinationRow[];
  days: ItineraryDayRow[];
  place_blocks: PlaceBlockRow[];
  timeline_items: TimelineItemRow[];
  transit_segments: TransitSegmentRow[];
  members: TripMemberRow[];
  expenses: TripExpenseRow[];
  expense_splits: ExpenseSplitRow[];
}

/**
 * Builds a complete, realistic "Japan Autumn — Tokyo, Kyoto & Osaka" seed payload
 * with real coordinates, Instagram/article source links, and transit connectors.
 */
export function buildDemoJapanTripSeed(ownerId: string): DemoJapanTripSeed {
  const now = new Date().toISOString();
  const tripId = crypto.randomUUID();

  const trip: TripRow = {
    id: tripId,
    owner_id: ownerId,
    title: "Japan Autumn",
    subtitle: "Tokyo, Kyoto & Osaka — coffee, shrines & backstreet ramen",
    country_code: "JP",
    cover_emoji: "🍁",
    cover_color: "#F9EAE4",
    start_date: "2026-11-12",
    end_date: "2026-11-20",
    default_currency: "JPY",
    is_archived: false,
    created_at: now,
    updated_at: now,
  };

  const destKeys = generateInitialSortKeys(3);
  const tokyoId = crypto.randomUUID();
  const kyotoId = crypto.randomUUID();
  const osakaId = crypto.randomUUID();

  const destinations: DestinationRow[] = [
    {
      id: tokyoId,
      trip_id: tripId,
      name: "Tokyo",
      region: "Kanto",
      notes: "Stay near Shibuya/Aoyama for easy morning walks & Yamanote access.",
      start_date: "2026-11-12",
      end_date: "2026-11-15",
      center_lat: 35.6762,
      center_lng: 139.6503,
      arrival_transit_summary: "Narita Express · 53m to Shibuya",
      sort_key: destKeys[0],
      created_at: now,
    },
    {
      id: kyotoId,
      trip_id: tripId,
      name: "Kyoto",
      region: "Kansai",
      notes: "Early starts for Fushimi Inari & Higashiyama before crowds.",
      start_date: "2026-11-15",
      end_date: "2026-11-18",
      center_lat: 35.0116,
      center_lng: 135.7681,
      arrival_transit_summary: "Nozomi Shinkansen · 2h 15m from Tokyo",
      sort_key: destKeys[1],
      created_at: now,
    },
    {
      id: osakaId,
      trip_id: tripId,
      name: "Osaka",
      region: "Kansai",
      notes: "Evening street food crawl in Dotonbori & Shinsekai.",
      start_date: "2026-11-18",
      end_date: "2026-11-20",
      center_lat: 34.6937,
      center_lng: 135.5023,
      arrival_transit_summary: "JR Special Rapid · 29m from Kyoto",
      sort_key: destKeys[2],
      created_at: now,
    },
  ];

  const dayKeysTokyo = generateInitialSortKeys(2);
  const dayKeysKyoto = generateInitialSortKeys(1);
  const dayKeysOsaka = generateInitialSortKeys(1);

  const day1Id = crypto.randomUUID();
  const day2Id = crypto.randomUUID();
  const day3Id = crypto.randomUUID();
  const day4Id = crypto.randomUUID();

  const days: ItineraryDayRow[] = [
    {
      id: day1Id,
      trip_id: tripId,
      destination_id: tokyoId,
      day_number: 1,
      date: "2026-11-12",
      title: "Meiji Forest, Omotesando & Shibuya Dusk",
      summary_notes: "Calm morning walk through Meiji Jingu, pour-over coffee, and sunset views.",
      sort_key: dayKeysTokyo[0],
      created_at: now,
    },
    {
      id: day2Id,
      trip_id: tripId,
      destination_id: tokyoId,
      day_number: 2,
      date: "2026-11-13",
      title: "Asakusa Old Town & Yanaka Ginza",
      summary_notes: "Classic temple morning followed by Yanaka cat-town backstreets.",
      sort_key: dayKeysTokyo[1],
      created_at: now,
    },
    {
      id: day3Id,
      trip_id: tripId,
      destination_id: kyotoId,
      day_number: 3,
      date: "2026-11-15",
      title: "Fushimi Torii Gates & Higashiyama Lanterns",
      summary_notes: "Sunrise hike at Fushimi Inari, then Keihan Line up to Gion.",
      sort_key: dayKeysKyoto[0],
      created_at: now,
    },
    {
      id: day4Id,
      trip_id: tripId,
      destination_id: osakaId,
      day_number: 4,
      date: "2026-11-18",
      title: "Kuromon Market & Dotonbori Canal Night",
      summary_notes: "Takoyaki, okonomiyaki, and neon canal reflections.",
      sort_key: dayKeysOsaka[0],
      created_at: now,
    },
  ];

  const makeBlock = (
    overrides: Partial<PlaceBlockRow> & {
      title: string;
      category: PlaceBlockRow["category"];
    }
  ): PlaceBlockRow => ({
    id: crypto.randomUUID(),
    trip_id: tripId,
    destination_id: tokyoId,
    address: null,
    lat: null,
    lng: null,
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
    created_by: ownerId,
    created_at: now,
    updated_at: now,
    ...overrides,
  });

  // Tokyo Day 1 blocks
  const meiji = makeBlock({
    destination_id: tokyoId,
    title: "Meiji Jingu Shrine",
    category: "sightseeing",
    address: "1-1 Yoyogikamizonocho, Shibuya City, Tokyo",
    lat: 35.6764,
    lng: 139.6993,
    google_maps_url: "https://www.google.com/maps/search/?api=1&query=35.6764,139.6993",
    estimated_duration_min: 75,
    cost_amount: 0,
    opening_hours: "05:20 – 17:20",
    source_links: [
      {
        url: "https://www.japan.travel/en/spot/1680/",
        platform: "article",
        title: "Japan Travel — Meiji Jingu Guide",
      },
    ],
    tags: ["shrine", "morning", "forest"],
    notes: "Enter from Harajuku South Torii; quietest before 09:30.",
  });

  const koffee = makeBlock({
    destination_id: tokyoId,
    title: "Koffee Mameya",
    category: "cafe",
    address: "4-15-3 Jingumae, Shibuya City, Tokyo",
    lat: 35.6673,
    lng: 139.7099,
    google_maps_url: "https://www.google.com/maps/search/?api=1&query=35.6673,139.7099",
    estimated_duration_min: 40,
    cost_amount: 1200,
    opening_hours: "10:00 – 18:00",
    source_links: [
      {
        url: "https://www.instagram.com/koffeemameya/",
        platform: "instagram",
        title: "Saved from @koffeemameya Reel",
      },
    ],
    tags: ["coffee", "omotesando"],
    notes: "Ask the barista for a light-roast Ethiopian pour-over.",
  });

  const afuri = makeBlock({
    destination_id: tokyoId,
    title: "AFURI Harajuku (Yuzu Shio Ramen)",
    category: "food",
    address: "1-1-7 Sendagaya, Shibuya City, Tokyo",
    lat: 35.6789,
    lng: 139.7115,
    google_maps_url: "https://www.google.com/maps/search/?api=1&query=35.6789,139.7115",
    estimated_duration_min: 50,
    cost_amount: 1450,
    opening_hours: "11:00 – 23:00",
    source_links: [
      {
        url: "https://afuri.com/",
        platform: "article",
        title: "AFURI Menu & Ticket Machine Guide",
      },
    ],
    tags: ["ramen", "lunch"],
    notes: "Order the signature Yuzu Shio Ramen with extra chashu.",
  });

  const shibuyaSky = makeBlock({
    destination_id: tokyoId,
    title: "Shibuya Sky Observation Deck",
    category: "sightseeing",
    address: "2-24-12 Shibuya, Shibuya City, Tokyo",
    lat: 35.6584,
    lng: 139.7022,
    google_maps_url: "https://www.google.com/maps/search/?api=1&query=35.6584,139.7022",
    estimated_duration_min: 75,
    cost_amount: 2500,
    opening_hours: "10:00 – 22:30",
    booking_status: "to_book",
    booking_url: "https://www.shibuya-scramble-square.com/sky/",
    tags: ["sunset", "viewpoint"],
    notes: "Book 16:40 sunset slot 2 weeks ahead.",
  });

  // Tokyo Day 2 blocks
  const sensoji = makeBlock({
    destination_id: tokyoId,
    title: "Senso-ji Temple & Nakamise-dori",
    category: "sightseeing",
    address: "2-3-1 Asakusa, Taito City, Tokyo",
    lat: 35.7148,
    lng: 139.7967,
    google_maps_url: "https://www.google.com/maps/search/?api=1&query=35.7148,139.7967",
    estimated_duration_min: 90,
    cost_amount: 0,
    tags: ["temple", "asakusa"],
  });

  const yanaka = makeBlock({
    destination_id: tokyoId,
    title: "Yanaka Ginza Shopping Street",
    category: "shopping",
    address: "3-13-1 Yanaka, Taito City, Tokyo",
    lat: 35.7278,
    lng: 139.7654,
    google_maps_url: "https://www.google.com/maps/search/?api=1&query=35.7278,139.7654",
    estimated_duration_min: 75,
    cost_amount: 1800,
    tags: ["retro", "snacks"],
  });

  // Kyoto Day 3 blocks
  const fushimi = makeBlock({
    destination_id: kyotoId,
    title: "Fushimi Inari Taisha",
    category: "sightseeing",
    address: "68 Fukakusa Yabunouchicho, Fushimi Ward, Kyoto",
    lat: 34.9671,
    lng: 135.7727,
    google_maps_url: "https://www.google.com/maps/search/?api=1&query=34.9671,135.7727",
    estimated_duration_min: 110,
    cost_amount: 0,
    opening_hours: "Open 24 hours",
    source_links: [
      {
        url: "https://www.instagram.com/explore/tags/fushimiinari/",
        platform: "instagram",
        title: "Sunrise Torii Loop Reel",
      },
    ],
    tags: ["sunrise", "hike", "torii"],
  });

  const kiyomizu = makeBlock({
    destination_id: kyotoId,
    title: "Kiyomizu-dera & Ninenzaka",
    category: "sightseeing",
    address: "1-294 Kiyomizu, Higashiyama Ward, Kyoto",
    lat: 34.9949,
    lng: 135.785,
    google_maps_url: "https://www.google.com/maps/search/?api=1&query=34.9949,135.7850",
    estimated_duration_min: 90,
    cost_amount: 500,
    opening_hours: "06:00 – 18:00",
    tags: ["autumn-leaves", "unesco"],
  });

  const gionTsujiri = makeBlock({
    destination_id: kyotoId,
    title: "Gion Tsujiri Matcha Parlor",
    category: "cafe",
    address: "573-3 Gionmachi Minamigawa, Higashiyama Ward, Kyoto",
    lat: 35.0036,
    lng: 135.7755,
    google_maps_url: "https://www.google.com/maps/search/?api=1&query=35.0036,135.7755",
    estimated_duration_min: 45,
    cost_amount: 1650,
    tags: ["matcha", "gion"],
  });

  // Osaka Day 4 blocks
  const kuromon = makeBlock({
    destination_id: osakaId,
    title: "Kuromon Ichiba Market",
    category: "food",
    address: "2-4-1 Nipponbashi, Chuo Ward, Osaka",
    lat: 34.6654,
    lng: 135.5063,
    google_maps_url: "https://www.google.com/maps/search/?api=1&query=34.6654,135.5063",
    estimated_duration_min: 75,
    cost_amount: 2800,
    tags: ["market", "seafood"],
  });

  const dotonbori = makeBlock({
    destination_id: osakaId,
    title: "Dotonbori Canal & Hozenji Yokocho",
    category: "nightlife",
    address: "Dotonbori, Chuo Ward, Osaka",
    lat: 34.6687,
    lng: 135.5013,
    google_maps_url: "https://www.google.com/maps/search/?api=1&query=34.6687,135.5013",
    estimated_duration_min: 90,
    cost_amount: 2400,
    tags: ["street-food", "neon"],
  });

  // Unscheduled Vault Inspiration Block
  const teamLabVault = makeBlock({
    destination_id: tokyoId,
    title: "teamLab Borderless Azabudai Hills",
    category: "activity",
    address: "Azabudai Hills Garden Plaza B, Minato City, Tokyo",
    lat: 35.6615,
    lng: 139.7406,
    google_maps_url: "https://www.google.com/maps/search/?api=1&query=35.6615,139.7406",
    estimated_duration_min: 120,
    cost_amount: 4200,
    booking_status: "to_book",
    tags: ["art", "vault-idea"],
    notes: "Unscheduled in Place Vault — drag onto Tokyo Day 2 if rainy.",
  });

  const place_blocks: PlaceBlockRow[] = [
    meiji,
    koffee,
    afuri,
    shibuyaSky,
    sensoji,
    yanaka,
    fushimi,
    kiyomizu,
    gionTsujiri,
    kuromon,
    dotonbori,
    teamLabVault,
  ];

  const d1Keys = generateInitialSortKeys(4);
  const d2Keys = generateInitialSortKeys(2);
  const d3Keys = generateInitialSortKeys(3);
  const d4Keys = generateInitialSortKeys(2);

  const mkItem = (
    dayId: string,
    block: PlaceBlockRow,
    sortKey: string,
    startTime: string
  ): TimelineItemRow => ({
    id: crypto.randomUUID(),
    trip_id: tripId,
    day_id: dayId,
    block_id: block.id,
    sort_key: sortKey,
    start_time: startTime,
    duration_min: block.estimated_duration_min,
    slot_notes: null,
    is_completed: false,
    created_at: now,
  });

  const d1Items = [
    mkItem(day1Id, meiji, d1Keys[0], "09:00"),
    mkItem(day1Id, koffee, d1Keys[1], "10:35"),
    mkItem(day1Id, afuri, d1Keys[2], "11:30"),
    mkItem(day1Id, shibuyaSky, d1Keys[3], "16:30"),
  ];
  const d2Items = [
    mkItem(day2Id, sensoji, d2Keys[0], "09:00"),
    mkItem(day2Id, yanaka, d2Keys[1], "11:00"),
  ];
  const d3Items = [
    mkItem(day3Id, fushimi, d3Keys[0], "07:30"),
    mkItem(day3Id, kiyomizu, d3Keys[1], "09:50"),
    mkItem(day3Id, gionTsujiri, d3Keys[2], "11:40"),
  ];
  const d4Items = [
    mkItem(day4Id, kuromon, d4Keys[0], "11:30"),
    mkItem(day4Id, dotonbori, d4Keys[1], "13:05"),
  ];

  const timeline_items: TimelineItemRow[] = [
    ...d1Items,
    ...d2Items,
    ...d3Items,
    ...d4Items,
  ];

  const transit_segments: TransitSegmentRow[] = [
    {
      id: crypto.randomUUID(),
      trip_id: tripId,
      day_id: day1Id,
      from_item_id: d1Items[0].id,
      to_item_id: d1Items[1].id,
      mode: "walk",
      duration_min: 18,
      distance_m: 1350,
      line_name: "Walk via Omotesando",
      cost_amount: 0,
      cost_currency: "JPY",
      notes: "Stroll down Cat Street side alleys.",
      route_geojson: null,
      is_manual_override: true,
    },
    {
      id: crypto.randomUUID(),
      trip_id: tripId,
      day_id: day1Id,
      from_item_id: d1Items[1].id,
      to_item_id: d1Items[2].id,
      mode: "walk",
      duration_min: 15,
      distance_m: 1300,
      line_name: "Walk through Jingumae",
      cost_amount: 0,
      cost_currency: "JPY",
      notes: null,
      route_geojson: null,
      is_manual_override: false,
    },
    {
      id: crypto.randomUUID(),
      trip_id: tripId,
      day_id: day1Id,
      from_item_id: d1Items[2].id,
      to_item_id: d1Items[3].id,
      mode: "train",
      duration_min: 14,
      distance_m: 2600,
      line_name: "JR Yamanote Line",
      cost_amount: 170,
      cost_currency: "JPY",
      notes: "Tap Suica at Harajuku -> Shibuya (Hachiko Exit).",
      route_geojson: null,
      is_manual_override: true,
    },
    {
      id: crypto.randomUUID(),
      trip_id: tripId,
      day_id: day2Id,
      from_item_id: d2Items[0].id,
      to_item_id: d2Items[1].id,
      mode: "metro",
      duration_min: 22,
      distance_m: 3800,
      line_name: "Tokyo Metro Ginza Line + JR",
      cost_amount: 320,
      cost_currency: "JPY",
      notes: "Asakusa -> Ueno -> Nippori.",
      route_geojson: null,
      is_manual_override: true,
    },
    {
      id: crypto.randomUUID(),
      trip_id: tripId,
      day_id: day3Id,
      from_item_id: d3Items[0].id,
      to_item_id: d3Items[1].id,
      mode: "train",
      duration_min: 24,
      distance_m: 4100,
      line_name: "Keihan Main Line",
      cost_amount: 220,
      cost_currency: "JPY",
      notes: "Fushimi-Inari Stn -> Kiyomizu-Gojo Stn, then uphill walk.",
      route_geojson: null,
      is_manual_override: true,
    },
    {
      id: crypto.randomUUID(),
      trip_id: tripId,
      day_id: day3Id,
      from_item_id: d3Items[1].id,
      to_item_id: d3Items[2].id,
      mode: "walk",
      duration_min: 18,
      distance_m: 1450,
      line_name: "Ninenzaka & Hanamikoji",
      cost_amount: 0,
      cost_currency: "JPY",
      notes: "Scenic stone-paved lanes.",
      route_geojson: null,
      is_manual_override: true,
    },
    {
      id: crypto.randomUUID(),
      trip_id: tripId,
      day_id: day4Id,
      from_item_id: d4Items[0].id,
      to_item_id: d4Items[1].id,
      mode: "walk",
      duration_min: 10,
      distance_m: 780,
      line_name: "Walk north to Dotonbori",
      cost_amount: 0,
      cost_currency: "JPY",
      notes: null,
      route_geojson: null,
      is_manual_override: false,
    },
  ];

  const memberYouId = crypto.randomUUID();
  const memberAaravId = crypto.randomUUID();
  const memberMeeraId = crypto.randomUUID();

  const members: TripMemberRow[] = [
    {
      id: memberYouId,
      trip_id: tripId,
      user_id: ownerId,
      display_name: "You",
      email: null,
      payment_handle: "you@upi",
      avatar_color: "#F9EAE4",
      avatar_emoji: "🍁",
      is_active: true,
      created_at: now,
    },
    {
      id: memberAaravId,
      trip_id: tripId,
      user_id: null,
      display_name: "Aarav",
      email: null,
      payment_handle: "aarav@upi",
      avatar_color: "#EBF2EE",
      avatar_emoji: "🍜",
      is_active: true,
      created_at: now,
    },
    {
      id: memberMeeraId,
      trip_id: tripId,
      user_id: null,
      display_name: "Meera",
      email: null,
      payment_handle: "meera@upi",
      avatar_color: "#EFECE3",
      avatar_emoji: "⛩️",
      is_active: true,
      created_at: now,
    },
  ];

  const participantInputs = [
    { memberId: memberYouId },
    { memberId: memberAaravId },
    { memberId: memberMeeraId },
  ];

  const demoExpenseSpecs: Array<{
    title: string;
    category: TripExpenseRow["category"];
    paidBy: string;
    amountMinor: number;
    date: string;
    dayId: string | null;
    notes: string;
  }> = [
    {
      title: "Shinkansen Nozomi Tickets (Tokyo → Kyoto)",
      category: "transit",
      paidBy: memberYouId,
      amountMinor: 42540,
      date: "2026-11-15",
      dayId: day3Id,
      notes: "3 reserved seats on SmartEX",
    },
    {
      title: "Ichiran Ramen Shibuya",
      category: "food",
      paidBy: memberAaravId,
      amountMinor: 3600,
      date: "2026-11-12",
      dayId: day1Id,
      notes: "Late-night tonkotsu bowls + extra chashu",
    },
    {
      title: "Kyoto Higashiyama Ryokan",
      category: "stay",
      paidBy: memberYouId,
      amountMinor: 66000,
      date: "2026-11-15",
      dayId: day3Id,
      notes: "2 nights tatami room + kaiseki breakfast",
    },
    {
      title: "TeamLab Planets Tokyo Tickets",
      category: "activity",
      paidBy: memberMeeraId,
      amountMinor: 11400,
      date: "2026-11-13",
      dayId: day2Id,
      notes: "3 timed-entry passes",
    },
    {
      title: "Shibuya Izakaya & Yakitori",
      category: "food",
      paidBy: memberAaravId,
      amountMinor: 9300,
      date: "2026-11-12",
      dayId: day1Id,
      notes: "Skewers, highballs & otsumami",
    },
  ];

  const expenses: TripExpenseRow[] = [];
  const expense_splits: ExpenseSplitRow[] = [];

  for (const spec of demoExpenseSpecs) {
    const expenseId = crypto.randomUUID();
    expenses.push({
      id: expenseId,
      trip_id: tripId,
      day_id: spec.dayId,
      place_block_id: null,
      transit_segment_id: null,
      title: spec.title,
      category: spec.category,
      paid_by_member_id: spec.paidBy,
      amount_minor: spec.amountMinor,
      currency: "JPY",
      fx_rate_to_base: 1,
      split_type: "equal",
      expense_date: spec.date,
      notes: spec.notes,
      is_settlement: false,
      receipt_photo_id: null,
      created_by: ownerId,
      created_at: now,
      updated_at: now,
    });

    const computed = computeSplits(spec.amountMinor, "equal", participantInputs);
    for (const s of computed) {
      expense_splits.push({
        id: crypto.randomUUID(),
        trip_id: tripId,
        expense_id: expenseId,
        member_id: s.memberId,
        share_amount_minor: s.shareAmountMinor,
        share_value: s.shareValue,
      });
    }
  }

  return {
    trip,
    destinations,
    days,
    place_blocks,
    timeline_items,
    transit_segments,
    members,
    expenses,
    expense_splits,
  };
}
