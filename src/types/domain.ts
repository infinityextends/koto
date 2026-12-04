import type {
  DestinationRow,
  ItineraryDayRow,
  PlaceBlockRow,
  TimelineItemRow,
  TransitSegmentRow,
  TripRow,
} from "./database";

export const PLACE_CATEGORIES = [
  "food",
  "cafe",
  "sightseeing",
  "stay",
  "shopping",
  "nature",
  "nightlife",
  "activity",
  "transit",
  "other",
] as const;

export type PlaceCategory = (typeof PLACE_CATEGORIES)[number];

export const BOOKING_STATUSES = [
  "none",
  "to_book",
  "booked",
  "paid",
] as const;

export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const TRANSIT_MODES = [
  "walk",
  "metro",
  "train",
  "tram",
  "shinkansen",
  "bus",
  "taxi",
  "drive",
  "bike",
  "ferry",
  "flight",
  "other",
] as const;

export type TransitMode = (typeof TRANSIT_MODES)[number];

export const SOURCE_PLATFORMS = [
  "google_maps",
  "instagram",
  "tiktok",
  "youtube",
  "article",
  "manual",
  "other",
] as const;

export type SourcePlatform = (typeof SOURCE_PLATFORMS)[number];

export const COLLABORATOR_ROLES = ["viewer", "editor"] as const;
export type CollaboratorRole = (typeof COLLABORATOR_ROLES)[number];

export const SHARE_PERMISSIONS = ["view", "edit"] as const;
export type SharePermission = (typeof SHARE_PERMISSIONS)[number];

export interface SourceLink {
  url: string;
  platform: SourcePlatform;
  title?: string | null;
  note?: string | null;
  added_at?: string | null;
}

export interface GeoJsonLineString {
  type: "LineString";
  coordinates: [number, number][];
}

export type PlaceBlock = PlaceBlockRow;

export interface TimelineItemWithBlock extends TimelineItemRow {
  block: PlaceBlock;
}

export type TransitSegment = TransitSegmentRow;

export interface DayWithTimeline extends ItineraryDayRow {
  items: TimelineItemWithBlock[];
  transit_segments: TransitSegment[];
}

export interface DestinationWithDays extends DestinationRow {
  days: DayWithTimeline[];
}

export interface TripWithTree extends TripRow {
  destinations: DestinationWithDays[];
  place_blocks: PlaceBlock[];
  role?: "owner" | CollaboratorRole;
}

export interface BudgetCurrencyTotal {
  currency: string;
  amount: number;
}

export interface BudgetSummary {
  by_currency: BudgetCurrencyTotal[];
  blocks_total_by_currency: BudgetCurrencyTotal[];
  transit_total_by_currency: BudgetCurrencyTotal[];
  by_destination: Record<string, BudgetCurrencyTotal[]>;
  by_day: Record<string, BudgetCurrencyTotal[]>;
}

export interface IngestedPlaceDraft {
  title: string;
  category: PlaceCategory;
  address?: string | null;
  lat?: number | null;
  lng?: number | null;
  google_maps_url?: string | null;
  cover_image_url?: string | null;
  estimated_duration_min: number;
  notes?: string | null;
  source_links: SourceLink[];
  tags: string[];
  confidence?: number;
}

export interface IngestResponse {
  status: "success" | "partial";
  needsManualCaption?: boolean;
  preservedUrl?: string;
  platform?: SourcePlatform;
  hint?: string;
  source_title?: string | null;
  drafts: IngestedPlaceDraft[];
}

export interface GeocodeResult {
  name: string;
  display_name: string;
  lat: number;
  lng: number;
  address?: string | null;
  category?: PlaceCategory;
  city?: string | null;
  country?: string | null;
  google_maps_url?: string;
}

export interface ShareLinkSummary {
  id: string;
  trip_id: string;
  permission: SharePermission;
  label: string | null;
  expires_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

export interface CollaboratorSummary {
  trip_id: string;
  user_id: string;
  role: CollaboratorRole;
  added_at: string;
  email?: string | null;
  full_name?: string | null;
  avatar_url?: string | null;
}

export interface SharedTripSnapshot {
  permission: SharePermission;
  label: string | null;
  expires_at: string | null;
  trip: TripRow;
  destinations: DestinationRow[];
  days: ItineraryDayRow[];
  place_blocks: PlaceBlock[];
  timeline_items: TimelineItemRow[];
  transit_segments: TransitSegment[];
}

export interface TimeOverlap {
  itemAId: string;
  itemBId: string;
  overlapMinutes: number;
}

export interface TransitEstimateResult {
  distance_m: number;
  duration_min: number;
  route_geojson: GeoJsonLineString | null;
  is_estimated_fallback: boolean;
  cached: boolean;
}
